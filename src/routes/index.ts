import {Router} from "express";
import meRouter, {profileRouter} from "../modules/user/user.route.ts";
import categoryRouter from "../modules/category/category.route.ts";
import productRouter from "../modules/product/product.route.ts";

const router= Router();

router.use("/me", meRouter);
router.use("/profile", profileRouter);
router.use("/categories", categoryRouter);
router.use("/products", productRouter);

export default router;