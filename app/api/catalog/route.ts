import { z } from "zod";
import { commandSchema, readSchema } from "@/lib/catalog/model";
import { CatalogError, catalogConnection, readCatalog, writeCatalog } from "@/lib/catalog/service";

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

function failure(error: unknown) {
  if (error instanceof CatalogError) return respond({ message: error.message }, error.status);
  if (error instanceof z.ZodError) {
    return respond({ message: error.issues[0]?.message ?? "Check the submitted values." }, 422);
  }
  if (error instanceof SyntaxError) return respond({ message: "Submit a valid JSON request." }, 400);
  console.error("Catalog request failed", error);
  return respond({ message: "Something went wrong while processing the request." }, 500);
}

export async function GET(request: Request) {
  try {
    const db = catalogConnection();
    const input = readSchema.parse(Object.fromEntries(new URL(request.url).searchParams));
    return respond(await readCatalog(db, input));
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return respond({ message: "Submit an application/json request." }, 415);
  }
  try {
    const db = catalogConnection();
    const command = commandSchema.parse(await request.json());
    return respond(await writeCatalog(db, command));
  } catch (error) {
    return failure(error);
  }
}
