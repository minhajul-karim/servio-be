import { Request, Response } from "express";
import { BodyRequest, QueryRequest } from "../../common/types/request";
import * as storeService from "./store.service";
import { CreateStoreInput, ListStoresQuery, UpdateStoreInput } from "./store.schema";

export async function create(req: BodyRequest<CreateStoreInput>, res: Response): Promise<void> {
  const store = await storeService.createStore(req.body);
  res.status(201).json(store);
}

export async function list(req: QueryRequest<ListStoresQuery>, res: Response): Promise<void> {
  const stores = await storeService.listStores(req.query);
  res.status(200).json(stores);
}

export async function get(req: Request<{ id: string }>, res: Response): Promise<void> {
  const store = await storeService.getStore(req.params.id);
  res.status(200).json(store);
}

export async function update(
  req: Request<{ id: string }, unknown, UpdateStoreInput>,
  res: Response,
): Promise<void> {
  const store = await storeService.updateStore(req.params.id, req.body);
  res.status(200).json(store);
}

export async function remove(req: Request<{ id: string }>, res: Response): Promise<void> {
  await storeService.deleteStore(req.params.id);
  res.status(204).send();
}
