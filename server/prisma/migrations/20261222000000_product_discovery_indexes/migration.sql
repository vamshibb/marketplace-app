CREATE INDEX "Product_createdAt_idx" ON "Product"("createdAt" DESC);
CREATE INDEX "Product_categoryId_createdAt_idx" ON "Product"("categoryId", "createdAt" DESC);
CREATE INDEX "Product_listingType_createdAt_idx" ON "Product"("listingType", "createdAt" DESC);
CREATE INDEX "Product_price_idx" ON "Product"("price");
CREATE INDEX "Order_productId_transactionType_status_requestedFrom_idx" ON "Order"("productId", "transactionType", "status", "requestedFrom");
