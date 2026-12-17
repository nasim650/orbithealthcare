-- CreateIndex
CREATE INDEX "Coupon_isActive_validFrom_validTo_idx" ON "Coupon"("isActive", "validFrom", "validTo");

-- CreateIndex
CREATE INDEX "HomepageSection_isActive_sortOrder_idx" ON "HomepageSection"("isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "StockNotification_notified_idx" ON "StockNotification"("notified");

-- CreateIndex
CREATE INDEX "StockNotification_productId_notified_idx" ON "StockNotification"("productId", "notified");
