import { VISOR_API_URL, getApiHeaders } from '../config/api';

export type WorkerCode = 'INBOUND' | 'INVENTORY' | 'OUTBOUND_SYNC' | 'OUTBOUND' | 'SNAPSHOT';
export type WorkerModule = 'INBOUND' | 'INVENTORY' | 'OUTBOUND' | 'REPORTS';
export type WorkerExecStatus = 'OK' | 'ERROR' | 'SKIPPED' | 'CONFIG';

export interface WorkerStatusItem {
  code: WorkerCode;
  module?: WorkerModule;
  name: string;
  description?: string;
  techName: string;
  enabled: boolean;
  intervalMinutes: number | null;
  scheduleHour: number | null;
  scheduleMinute: number | null;
  cronExpression: string;
  updatedBy: string | null;
  updatedAt: string | null;
  running: boolean;
  lastRunAt: string | null;
  lastDurationMs: number | null;
  lastStatus: WorkerExecStatus | null;
  lastDetail: string | null;
  nextRun: string | null;
  pending: number;
  errors: number;
  coverageLabel: string | null;
}

export interface WorkerLogItem {
  id: string;
  timestamp: string;
  workerCode: WorkerCode | 'GLOBAL';
  workerLabel: string;
  origin: string;
  durationMs: number | null;
  status: WorkerExecStatus;
  detail: string;
}

export interface WorkersDashboardResponse {
  serverInfo: {
    hostname: string;
    port: number;
    nodeEnv: string;
    enableWorkersEnv: boolean;
    snapshotEnabledEnv: boolean;
    lockOwner: string | null;
    persistenceMode: 'SQL' | 'MEMORY';
    timestamp: string;
  };
  workers: WorkerStatusItem[];
  logs: WorkerLogItem[];
}

async function handleJson<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => null);
  if (!res.ok || !body || body.status === 'error') {
    throw new Error(body?.message || `Error HTTP ${res.status} al comunicarse con el servidor.`);
  }
  return body.data as T;
}

export const workersService = {
  async getStatus(): Promise<WorkersDashboardResponse> {
    const res = await fetch(`${VISOR_API_URL}/workers`, {
      headers: getApiHeaders()
    });
    return handleJson<WorkersDashboardResponse>(res);
  },

  async updateWorker(
    code: WorkerCode,
    payload: {
      enabled?: boolean;
      intervalMinutes?: number;
      scheduleHour?: number;
      scheduleMinute?: number;
    }
  ): Promise<WorkersDashboardResponse> {
    const res = await fetch(`${VISOR_API_URL}/workers/${code}`, {
      method: 'PATCH',
      headers: getApiHeaders(),
      body: JSON.stringify(payload)
    });
    return handleJson<WorkersDashboardResponse>(res);
  },

  async toggleAll(enabled: boolean): Promise<WorkersDashboardResponse> {
    const res = await fetch(`${VISOR_API_URL}/workers/all`, {
      method: 'PATCH',
      headers: getApiHeaders(),
      body: JSON.stringify({ enabled })
    });
    return handleJson<WorkersDashboardResponse>(res);
  },

  async runWorkerNow(
    code: WorkerCode
  ): Promise<{ result: { accepted: boolean; status: string; detail: string }; data: WorkersDashboardResponse }> {
    const res = await fetch(`${VISOR_API_URL}/workers/${code}/run`, {
      method: 'POST',
      headers: getApiHeaders()
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body || body.status === 'error') {
      throw new Error(body?.message || `Error HTTP ${res.status} al ejecutar el worker.`);
    }
    return { result: body.result, data: body.data };
  },

  async runQueuesNow(): Promise<WorkersDashboardResponse> {
    const res = await fetch(`${VISOR_API_URL}/workers/run-queues`, {
      method: 'POST',
      headers: getApiHeaders()
    });
    return handleJson<WorkersDashboardResponse>(res);
  }
};
