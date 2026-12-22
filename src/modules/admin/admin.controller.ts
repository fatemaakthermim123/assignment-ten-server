import type { Request, Response } from 'express';
import { ObjectId } from 'mongodb';
import { HttpError } from '../../lib/httpError.ts';
import '../../types/express-user.ts';
import adminService, { type TransactionStatus } from './admin.service.ts';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

function parsePositiveInt(value: unknown, fallback: number, max?: number): number {
  const parsed = typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isInteger(parsed) || parsed < 1) {
    return fallback;
  }
  return max === undefined ? parsed : Math.min(parsed, max);
}

type StatusBody = {
  accountStatus?: unknown;
};

function parseStatusBody(body: unknown): 'active' | 'inactive' {
  const parsed = body as StatusBody | null | undefined;
  if (!parsed || typeof parsed.accountStatus !== 'string') {
    throw new HttpError(400, 'accountStatus is required');
  }
  if (parsed.accountStatus !== 'active' && parsed.accountStatus !== 'inactive') {
    throw new HttpError(400, 'accountStatus must be active or inactive');
  }
  return parsed.accountStatus;
}

async function getAdminDashboard(req: Request, res: Response): Promise<void> {
  const userId = req.user?._id;
  if (!userId) {
    throw new HttpError(401, 'Unauthorized');
  }
  const dashboard = await adminService.getAdminDashboard();
  res.json({ success: true, ...dashboard });
}

async function getManagers(req: Request, res: Response): Promise<void> {
  const page = parsePositiveInt(req.query.page, DEFAULT_PAGE);
  const limit = parsePositiveInt(req.query.limit, DEFAULT_LIMIT, MAX_LIMIT);
  const search = typeof req.query.search === 'string' && req.query.search.trim() !== '' ? req.query.search.trim() : undefined;
  const managers = await adminService.getManagers(page, limit, search);
  res.json({ success: true, ...managers });
}

async function patchManagerStatus(req: Request, res: Response): Promise<void> {
  const rawId = req.params.id;
  const id = typeof rawId === 'string' ? rawId : rawId[0];
  if (typeof id !== 'string' || !ObjectId.isValid(id)) {
    throw new HttpError(400, 'Invalid manager id');
  }
  const accountStatus = parseStatusBody(req.body);
  await adminService.patchManagerStatus(new ObjectId(id), accountStatus);
  res.json({ success: true });
}

function parseTransactionStatus(value: unknown): TransactionStatus | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value !== 'paid' && value !== 'unpaid' && value !== 'failed') {
    throw new HttpError(400, 'status must be paid, unpaid or failed');
  }
  return value;
}

async function getTransactions(req: Request, res: Response): Promise<void> {
  const page = parsePositiveInt(req.query.page, DEFAULT_PAGE);
  const limit = parsePositiveInt(req.query.limit, DEFAULT_LIMIT, MAX_LIMIT);
  const status = parseTransactionStatus(req.query.status);
  const transactions = await adminService.getTransactions(page, limit, status);
  res.json({ success: true, ...transactions });
}

export default { getAdminDashboard, getManagers, patchManagerStatus, getTransactions };
