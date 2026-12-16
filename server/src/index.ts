import express from "express";
import cors from "cors";
import categoryRoutes from "./routes/category.routes";
import { env } from "./config/env";

import authRoutes from "./routes/auth.routes";
import {
  authMiddleware,
} from "./middleware/authMiddleware";
import productRoutes from "./routes/product.routes";
import { errorMiddleware } from "./middleware/errorMiddleware";
import favoriteRoutes
  from "./routes/favorite.routes";
import reviewRoutes
  from "./routes/review.routes";
import productMediaRoutes
  from "./routes/productMedia.routes";
import conversationRoutes
  from "./routes/conversation.routes";
import messageRoutes
  from "./routes/message.routes";
import notificationRoutes
  from "./routes/notification.routes";
import orderRoutes from "./routes/order.routes";
import paymentRoutes from "./routes/payment.routes";
import rentalDisputeRoutes from "./routes/rentalDispute.routes";

import userReviewRoutes from "./routes/userReview.routes";
import userRoutes from "./routes/user.routes";
import realtimeRoutes from "./routes/realtime.routes";
import userReportRoutes from "./routes/userReport.routes";
import userBlockRoutes from "./routes/userBlock.routes";
import adminUserRoutes from "./routes/adminUser.routes";

const app = express();

app.use(cors());
app.use("/api/payments/webhooks", express.raw({ type: "*/*", limit: "1mb" }));
app.use(express.json());

app.get(
  "/api/protected",
  authMiddleware,
  (req, res) => {
    res.json({
      message: "Protected route works",
    });
  }
);



app.get("/", (_, res) => {
  res.json({
    message: "Marketplace API running",
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/favorites", favoriteRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/user-reviews", userReviewRoutes);
app.use("/api/users", userRoutes);
app.use("/api/products", productMediaRoutes);
app.use("/api", conversationRoutes);
app.use("/api", messageRoutes);
app.use("/api", notificationRoutes);
app.use("/api", realtimeRoutes);
app.use("/api", orderRoutes);
app.use("/api", paymentRoutes);
app.use("/api", rentalDisputeRoutes);
app.use("/api/user-reports", userReportRoutes);
app.use("/api/user-blocks", userBlockRoutes);
app.use("/api/admin/users", adminUserRoutes);
app.use(errorMiddleware);

app.listen(env.PORT, () => {
  console.log(`Server running on port ${env.PORT}`);
});
