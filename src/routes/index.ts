import {Router} from "express";
import meRouter, {profileRouter} from "../modules/user/user.route.ts";

const router= Router();

router.use("/me", meRouter);
router.use("/profile", profileRouter);

export default router;