import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { createAuditLog } from '@/lib/audit'
import {
  getAppBaseUrl,
  getSSLCommerzConfig,
  isSuccessfulSSLCommerzStatus,
  parseSSLCommerzPayload,
  validateSSLCommerzTransaction,
  verifySSLCommerzSignature,
} from '@/lib/sslcommerz'
import { appendPaymentEventLog, recordPaymentEvent } from '@/lib/payment-sync'

type CallbackKind = 'success' | 'fail' | 'cancel' | 'ipn'

function redirectFor(request: NextRequest, orderId: string, status: string) {
  const baseUrl = getAppBaseUrl(request)
  const url = new URL('/', baseUrl)
  url.searchParams.set('payment', status)
  url.searchParams.set('orderId', orderId)
  return NextResponse.redirect(url)
}

function statusFor(kind: CallbackKind, payloadStatus: string | undefined) {
  if (kind === 'fail') return 'FAILED'
  if (kind === 'cancel') return 'CANCELLED'
  return payloadStatus || 'PENDING'
}

export async function handleSSLCommerzCallback(request: NextRequest, kind: CallbackKind) {
  try {
    const config = await getSSLCommerzConfig()
    if (!config) {
      return NextResponse.json(
        { success: false, error: 'SSLCOMMERZ credentials are not configured' },
        { status: 503 }
      )
    }

    const payload = await parseSSLCommerzPayload(request)
    const orderId = payload.value_a
    const transactionId = payload.tran_id
    const valId = payload.val_id
    const reportedStatus = statusFor(kind, payload.status)

    if (!orderId || !transactionId) {
      return NextResponse.json(
        { success: false, error: 'Invalid payment callback payload' },
        { status: 400 }
      )
    }

    const order = await db.order.findUnique({
      where: { id: orderId },
      include: { payment: true },
    })

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Order not found' },
        { status: 404 }
      )
    }

    // EVERY callback kind (success/fail/cancel/ipn) must carry a valid
    // signature. Unsigned callbacks are rejected before any state change.
    const signatureValid = verifySSLCommerzSignature(payload, config.storePassword)
    if (!signatureValid) {
      await createAuditLog({
        action: `payment_${kind}_unsigned_rejected`,
        module: 'payments',
        referenceId: order.id,
        newData: { orderId, transactionId, kind },
      })
      if (kind === 'ipn') {
        return NextResponse.json({ success: false, error: 'Invalid signature' }, { status: 400 })
      }
      // Browser redirects still land the customer on a failure view, but no
      // payment/order state is written for an unauthenticated callback.
      return redirectFor(request, orderId, kind === 'cancel' ? 'cancelled' : 'failed')
    }

    // Transaction-id mismatch: append a forensic log entry ONLY. Never
    // mutate status/transactionId/amount on the canonical payment row.
    if (order.payment?.transactionId && order.payment.transactionId !== transactionId) {
      await appendPaymentEventLog({
        orderId,
        event: `${kind}_transaction_mismatch`,
        message: `Expected ${order.payment.transactionId}, received ${transactionId}`,
        payload,
      })
      return kind === 'ipn'
        ? NextResponse.json({ success: false, error: 'Transaction mismatch' }, { status: 409 })
        : redirectFor(request, orderId, 'failed')
    }

    const duplicate = await db.payment.findFirst({
      where: {
        transactionId,
        orderId: { not: orderId },
      },
    })
    if (duplicate) {
      return kind === 'ipn'
        ? NextResponse.json({ success: false, error: 'Duplicate transaction id' }, { status: 409 })
        : redirectFor(request, orderId, 'failed')
    }

    let validation: Record<string, unknown> | null = null
    if (valId) {
      validation = await validateSSLCommerzTransaction(valId, config)
    }

    const validationStatus = typeof validation?.status === 'string' ? validation.status : null
    const reportedAmount = Number(payload.amount || payload.currency_amount || 0)
    const validatedAmount = Number(validation?.amount || validation?.currency_amount || reportedAmount)
    const amountMatches = Math.abs((validatedAmount || reportedAmount) - order.totalAmount) < 0.01
    const statusValid = isSuccessfulSSLCommerzStatus(reportedStatus) && isSuccessfulSSLCommerzStatus(validationStatus)

    if (kind === 'success' || kind === 'ipn') {
      if (!validation || !statusValid || !amountMatches) {
        await appendPaymentEventLog({
          orderId,
          event: `${kind}_verification_failed`,
          message: `statusValid=${statusValid}; amountMatches=${amountMatches}`,
          payload,
        })

        return kind === 'ipn'
          ? NextResponse.json({ success: false, error: 'Payment verification failed' }, { status: 400 })
          : redirectFor(request, orderId, 'failed')
      }
    }

    const finalStatus = kind === 'fail' ? 'FAILED' : kind === 'cancel' ? 'CANCELLED' : reportedStatus
    // The order total is authoritative: never trust a client-reported amount.
    const payment = await recordPaymentEvent({
      orderId,
      event: kind,
      status: finalStatus,
      transactionId,
      amount: order.totalAmount,
      payload,
      validation,
    })

    await createAuditLog({
      action: `payment_${kind}`,
      module: 'payments',
      referenceId: payment.id,
      newData: {
        orderId,
        transactionId,
        status: finalStatus,
        validationStatus,
        signatureValid,
      },
    })

    if (kind === 'ipn') {
      return NextResponse.json({ success: true, data: { orderId, transactionId, status: payment.status } })
    }

    return redirectFor(request, orderId, payment.status === 'paid' ? 'success' : payment.status)
  } catch (error) {
    console.error(`SSLCOMMERZ ${kind} callback error:`, error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}
