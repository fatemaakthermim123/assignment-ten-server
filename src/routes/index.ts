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
import managerOrderRouter from "../modules/manager-order/manager-order.route.ts";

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
router.use("/customer", customerOrderRouter);
router.use("/manager/orders", managerOrderRouter);

export default router;