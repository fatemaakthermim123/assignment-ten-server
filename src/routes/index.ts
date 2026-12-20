import {Router} from "express";
import meRouter, {profileRouter} from "../modules/user/user.route.ts";
import categoryRouter from "../modules/category/category.route.ts";
import productRouter from "../modules/product/product.route.ts";
import uploadRouter from "../modules/upload/upload.route.ts";
import managerProductRouter from "../modules/manager-product/manager-product.route.ts";
import cartRouter from "../modules/cart/cart.route.ts";

const router= Router();

router.use("/me", meRouter);
router.use("/profile", profileRouter);
router.use("/categories", categoryRouter);
router.use("/products", productRouter);
router.use("/upload", uploadRouter);
router.use("/manager/products", managerProductRouter);
router.use("/cart", cartRouter);

export default router;