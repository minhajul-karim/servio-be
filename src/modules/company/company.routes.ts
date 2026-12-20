import { Router } from "express";
import { validate } from "../../common/middlewares/validate";
import { requireAuth } from "../../common/middlewares/require-auth";
import { requireRole } from "../../common/middlewares/require-role";
import { generalRequestLimiter } from "../../common/middlewares/rate-limit";
import { createCompanySchema, updateCompanySchema, companyIdParamsSchema } from "./company.schema";
import * as companyController from "./company.controller";

const router = Router();

router.use(generalRequestLimiter, requireAuth, requireRole("SUPER_ADMIN"));

router.post("/", validate(createCompanySchema), companyController.create);
router.get("/", companyController.list);
router.get("/:id", validate(companyIdParamsSchema, "params"), companyController.get);
router.patch(
  "/:id",
  validate(companyIdParamsSchema, "params"),
  validate(updateCompanySchema),
  companyController.update,
);
router.delete("/:id", validate(companyIdParamsSchema, "params"), companyController.remove);

export default router;
