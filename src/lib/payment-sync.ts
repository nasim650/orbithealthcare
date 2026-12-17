import { db } from '@/lib/db'
import { appendPaymentLog, isSuccessfulSSLCommerzStatus } from '@/lib/sslcommerz'

export async function recordPaymentEvent(params: {
  orderId: string
  event: string
  status: string
  transactionId?: string | null
  amount?: number | null
  payload?: Record<string, unknown>
  validation?: Record<string, unknown> | null
  message?: string
}) {
  return db.$transaction(async (tx) => {
    const existing = await tx.payment.findUnique({ where: { orderId: params.orderId } })

    if (params.transactionId) {
      const existingTransaction = await tx.payment.findFirst({
        where: {
          transactionId: params.transactionId,
          orderId: { not: params.orderId },
        },
      })
      if (existingTransaction) {
        throw new Error('Duplicate transaction id detected')
      }
    }

    const validationStatus = typeof params.validation?.status === 'string' ? params.validation.status : null
    const log = appendPaymentLog(existing?.gatewayResponse, {
      event: params.event,
      status: params.status,
      transactionId: params.transactionId || existing?.transactionId || null,
      validationStatus,
      message: params.message,
      payload: {
        ...(params.payload || {}),
        validation: params.validation || undefined,
      },
    })

    const paid = isSuccessfulSSLCommerzStatus(params.status) && isSuccessfulSSLCommerzStatus(validationStatus || params.status)
    const alreadyPaid = existing?.status === 'paid'

    // Never downgrade a paid payment; only transition to paid from a non-paid state.
    const paymentStatus = alreadyPaid ? 'paid' : paid ? 'paid' : params.status.toLowerCase()
    // Never reset paidAt on replay; only stamp it on the actual transition.
    const paidAt = alreadyPaid ? existing?.paidAt : paid ? new Date() : existing?.paidAt || null
    // Never overwrite a stored transaction id with a different one.
    const transactionId = existing?.transactionId || params.transactionId || null

    const payment = await tx.payment.upsert({
      where: { orderId: params.orderId },
      update: {
        method: 'online',
        gateway: 'sslcommerz',
        transactionId,
        status: paymentStatus,
        amount: params.amount ?? existing?.amount ?? 0,
        gatewayResponse: log,
        paidAt,
      },
      create: {
        orderId: params.orderId,
        method: 'online',
        gateway: 'sslcommerz',
        transactionId: params.transactionId || null,
        status: paymentStatus,
        amount: params.amount ?? 0,
        gatewayResponse: log,
        paidAt,
      },
    })

    const mappedStatus = params.status.toLowerCase()
    const orderPaymentStatus = alreadyPaid
      ? 'paid'
      : paid
        ? 'paid'
        : mappedStatus === 'cancelled'
          ? 'cancelled'
          : mappedStatus === 'failed'
            ? 'failed'
            : 'pending'

    const order = await tx.order.findUnique({
      where: { id: params.orderId },
      select: { orderStatus: true },
    })

    const orderData: Record<string, unknown> = {
      paymentStatus: orderPaymentStatus,
      ...(payment.method ? { paymentMethod: payment.method } : {}),
    }
    // Advance pending -> confirmed on payment, but never resurrect or
    // regress an order that has moved on (cancelled/shipped/delivered/...).
    if (paid && order?.orderStatus === 'pending') {
      orderData.orderStatus = 'confirmed'
    }

    await tx.order.update({
      where: { id: params.orderId },
      data: orderData,
    })

    await tx.deliveryLabel.updateMany({
      where: { orderId: params.orderId },
      data: { paymentStatus: orderPaymentStatus },
    })

    return payment
  })
}

// Append a forensic entry to the payment log WITHOUT changing any state
// (status, transactionId, amount, paidAt). Used for rejected/forged
// callbacks so the canonical payment row is never corrupted.
export async function appendPaymentEventLog(params: {
  orderId: string
  event: string
  message?: string
  payload?: Record<string, unknown>
}) {
  const existing = await db.payment.findUnique({ where: { orderId: params.orderId } })
  if (!existing) return null

  const log = appendPaymentLog(existing.gatewayResponse, {
    event: params.event,
    status: 'logged_only',
    transactionId: existing.transactionId,
    message: params.message,
    payload: params.payload,
  })

  return db.payment.update({
    where: { orderId: params.orderId },
    data: { gatewayResponse: log },
  })
}
