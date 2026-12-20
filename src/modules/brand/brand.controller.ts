import { Request, Response } from "express";
import { BodyRequest, QueryRequest } from "../../common/types/request";
import * as brandService from "./brand.service";
import { CreateBrandInput, ListBrandsQuery, UpdateBrandInput } from "./brand.schema";

export async function create(req: BodyRequest<CreateBrandInput>, res: Response): Promise<void> {
  const brand = await brandService.createBrand(req.body);
  res.status(201).json(brand);
}

export async function list(req: QueryRequest<ListBrandsQuery>, res: Response): Promise<void> {
  const brands = await brandService.listBrands(req.query);
  res.status(200).json(brands);
}

export async function get(req: Request<{ id: string }>, res: Response): Promise<void> {
  const brand = await brandService.getBrand(req.params.id);
  res.status(200).json(brand);
}

export async function update(
  req: Request<{ id: string }, unknown, UpdateBrandInput>,
  res: Response,
): Promise<void> {
  const brand = await brandService.updateBrand(req.params.id, req.body);
  res.status(200).json(brand);
}

export async function remove(req: Request<{ id: string }>, res: Response): Promise<void> {
  await brandService.deleteBrand(req.params.id);
  res.status(204).send();
}
