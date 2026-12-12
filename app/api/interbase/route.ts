import { NextRequest, NextResponse } from 'next/server';
import {
  InterBaseValidationError,
  ensureClientesTable,
  formatInterBaseError,
  getServerInterBaseDefaults,
  insertCliente,
  listClientes,
  testInterBaseConnection,
  type InterBaseConnectionInput,
} from '@/lib/server/interbaseBridge';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type InterBaseActionBody =
  | {
      action: 'test';
      connection?: InterBaseConnectionInput;
    }
  | {
      action: 'ensure_table';
      connection?: InterBaseConnectionInput;
    }
  | {
      action: 'list_clientes';
      connection?: InterBaseConnectionInput;
    }
  | {
      action: 'insert_cliente';
      connection?: InterBaseConnectionInput;
      cliente?: {
        codigo: number;
        nome: string;
        cidade: string;
      };
    };

function isSameOriginRequest(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (!host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

export async function GET() {
  const defaults = getServerInterBaseDefaults();
  return NextResponse.json({
    ok: true,
    ...defaults,
  });
}

export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json(
      { ok: false, error: 'Origem da requisição não permitida.' },
      { status: 403 }
    );
  }

  let body: InterBaseActionBody;
  try {
    body = (await req.json()) as InterBaseActionBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Corpo JSON inválido.' },
      { status: 400 }
    );
  }

  if (!body || typeof body !== 'object' || typeof body.action !== 'string') {
    return NextResponse.json(
      { ok: false, error: 'Ação InterBase inválida.' },
      { status: 400 }
    );
  }

  const connection = body.connection ?? {};

  try {
    switch (body.action) {
      case 'test': {
        const result = await testInterBaseConnection(connection);
        return NextResponse.json({ ok: true, ...result });
      }

      case 'ensure_table': {
        const result = await ensureClientesTable(connection);
        return NextResponse.json({ ok: true, ...result });
      }

      case 'list_clientes': {
        const rows = await listClientes(connection);
        return NextResponse.json({ ok: true, rows });
      }

      case 'insert_cliente': {
        if (!body.cliente || typeof body.cliente !== 'object') {
          return NextResponse.json(
            { ok: false, error: 'Dados do cliente não informados.' },
            { status: 400 }
          );
        }
        const result = await insertCliente(connection, body.cliente);
        return NextResponse.json({ ok: true, ...result });
      }

      default:
        return NextResponse.json(
          { ok: false, error: 'Operação não suportada.' },
          { status: 400 }
        );
    }
  } catch (err) {
    const status = err instanceof InterBaseValidationError ? 400 : 500;
    const message = formatInterBaseError(err, connection.database);
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
