import {Router} from "express";
import meRouter, {profileRouter} from "../modules/user/user.route.ts";
import categoryRouter from "../modules/category/category.route.ts";
import productRouter from "../modules/product/product.route.ts";
import uploadRouter from "../modules/upload/upload.route.ts";
import managerProductRouter from "../modules/manager-product/manager-product.route.ts";
import cartRouter from "../modules/cart/cart.route.ts";
import checkoutRouter from "../modules/checkout/checkout.route.ts";
import paymentRouter from "../modules/payment/payment.route.ts";
import customerOrderRouter from "../modules/customer-order/customer-order.route.ts";
import { customerDashboardRouter, managerDashboardRouter } from "../modules/dashboard/dashboard.route.ts";
import adminRouter from "../modules/admin/admin.route.ts";
import managerOrderRouter from "../modules/manager-order/manager-order.route.ts";
import aiRouter from "../modules/ai/ai.route.ts";

const router= Router();

router.use("/me", meRouter);
router.use("/profile", profileRouter);
router.use("/categories", categoryRouter);
router.use("/products", productRouter);
router.use("/upload", uploadRouter);
router.use("/manager/products", managerProductRouter);
router.use("/cart", cartRouter);
router.use("/checkout", checkoutRouter);
router.use("/payments", paymentRouter);
router.use("/customer/dashboard", customerDashboardRouter);
router.use("/customer", customerOrderRouter);
router.use("/admin", adminRouter);
router.use("/manager/dashboard", managerDashboardRouter);
router.use("/manager/orders", managerOrderRouter);
router.use("/ai", aiRouter);

export default router;