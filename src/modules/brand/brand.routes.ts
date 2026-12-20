import { Router } from "express";
import { validate } from "../../common/middlewares/validate";
import { requireAuth } from "../../common/middlewares/require-auth";
import { requireRole } from "../../common/middlewares/require-role";
import { generalRequestLimiter } from "../../common/middlewares/rate-limit";
import {
  createBrandSchema,
  updateBrandSchema,
  listBrandsQuerySchema,
  brandIdParamsSchema,
} from "./brand.schema";
import * as brandController from "./brand.controller";

const router = Router();

router.use(generalRequestLimiter, requireAuth, requireRole("SUPER_ADMIN"));

router.post("/", validate(createBrandSchema), brandController.create);
router.get("/", validate(listBrandsQuerySchema, "query"), brandController.list);
router.get("/:id", validate(brandIdParamsSchema, "params"), brandController.get);
router.patch(
  "/:id",
  validate(brandIdParamsSchema, "params"),
  validate(updateBrandSchema),
  brandController.update,
);
router.delete("/:id", validate(brandIdParamsSchema, "params"), brandController.remove);

export default router;
