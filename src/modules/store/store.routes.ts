import { Router } from "express";
import { validate } from "../../common/middlewares/validate";
import { requireAuth } from "../../common/middlewares/require-auth";
import { requireRole } from "../../common/middlewares/require-role";
import { generalRequestLimiter } from "../../common/middlewares/rate-limit";
import {
  createStoreSchema,
  updateStoreSchema,
  listStoresQuerySchema,
  storeIdParamsSchema,
} from "./store.schema";
import * as storeController from "./store.controller";

const router = Router();

router.use(generalRequestLimiter, requireAuth, requireRole("SUPER_ADMIN"));

router.post("/", validate(createStoreSchema), storeController.create);
router.get("/", validate(listStoresQuerySchema, "query"), storeController.list);
router.get("/:id", validate(storeIdParamsSchema, "params"), storeController.get);
router.patch(
  "/:id",
  validate(storeIdParamsSchema, "params"),
  validate(updateStoreSchema),
  storeController.update,
);
router.delete("/:id", validate(storeIdParamsSchema, "params"), storeController.remove);

export default router;
