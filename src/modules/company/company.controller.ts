import { Request, Response } from "express";
import { BodyRequest } from "../../common/types/request";
import * as companyService from "./company.service";
import { CreateCompanyInput, UpdateCompanyInput } from "./company.schema";

export async function create(req: BodyRequest<CreateCompanyInput>, res: Response): Promise<void> {
  const company = await companyService.createCompany(req.body);
  res.status(201).json(company);
}

export async function list(_req: Request, res: Response): Promise<void> {
  const companies = await companyService.listCompanies();
  res.status(200).json(companies);
}

export async function get(req: Request<{ id: string }>, res: Response): Promise<void> {
  const company = await companyService.getCompany(req.params.id);
  res.status(200).json(company);
}

export async function update(
  req: Request<{ id: string }, unknown, UpdateCompanyInput>,
  res: Response,
): Promise<void> {
  const company = await companyService.updateCompany(req.params.id, req.body);
  res.status(200).json(company);
}

export async function remove(req: Request<{ id: string }>, res: Response): Promise<void> {
  await companyService.deleteCompany(req.params.id);
  res.status(204).send();
}
