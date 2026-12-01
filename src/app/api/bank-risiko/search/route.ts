import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateEmbedding } from "@/lib/embedding";
import { checkPermission } from "@/lib/access-control";

type SemanticUnavailableReason =
  | "pgvector_unavailable"
  | "no_embeddings"
  | "embedding_auth_failed"
  | "embedding_failed";

const SELECT_FIELDS = `
  SELECT
    ir.id,
    ir.risiko,
    ir.penyebab,
    ir.dampak,
    ir.tahun,
    ir."jenisRisikoId" as jenis_risiko_id,
    jr.nama as jenis_risiko_nama,
    ir."sumberRisikoId" as sumber_risiko_id,
    sr.nama as sumber_risiko_nama,
    ir."kategoriRisikoId" as kategori_risiko_id,
    kr.nama as kategori_risiko_nama,
    ir."areaDampakId" as area_dampak_id,
    ad.nama as area_dampak_nama,
    ir."sasaranId" as sasaran_id,
    s.nama as sasaran_nama,
    ir."kegiatanId" as kegiatan_id,
    k.nama as kegiatan_nama,
    ir."prosesBisnisId" as proses_bisnis_id,
    pb.nama as proses_bisnis_nama,
    ir."unitKerjaId" as unit_kerja_id,
    uk.nama as unit_kerja_nama`;

const FROM_JOINS = `
  FROM "IdentifikasiRisiko" ir
  LEFT JOIN "JenisRisiko" jr ON jr.id = ir."jenisRisikoId"
  LEFT JOIN "SumberRisiko" sr ON sr.id = ir."sumberRisikoId"
  LEFT JOIN "KategoriRisiko" kr ON kr.id = ir."kategoriRisikoId"
  LEFT JOIN "AreaDampak" ad ON ad.id = ir."areaDampakId"
  LEFT JOIN "Sasaran" s ON s.id = ir."sasaranId"
  LEFT JOIN "Kegiatan" k ON k.id = ir."kegiatanId"
  LEFT JOIN "ProsesBisnis" pb ON pb.id = ir."prosesBisnisId"
  LEFT JOIN "UnitKerja" uk ON uk.id = ir."unitKerjaId"`;

function normalizePaging(limit: number, page: number) {
  const safeLimit = Number.isFinite(Number(limit)) && Number(limit) > 0
    ? Math.floor(Number(limit))
    : 20;
  const safePage = Number.isFinite(Number(page)) && Number(page) > 0
    ? Math.floor(Number(page))
    : 1;
  const offset = (safePage - 1) * safeLimit;
  return { safeLimit, safePage, offset };
}

async function getInitialRisks(
  tahun: number | undefined,
  limit: number,
  page: number
) {
  const { safeLimit, safePage, offset } = normalizePaging(limit, page);

  if (tahun) {
    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM "IdentifikasiRisiko" ir
      WHERE ir."archivedAt" IS NULL
        AND ir.tahun = $1
    `;
    const [{ total }] = await prisma.$queryRawUnsafe<Array<{ total: number }>>(
      countQuery,
      Number(tahun)
    );

    const query = `
      ${SELECT_FIELDS},
      0::float AS similarity
      ${FROM_JOINS}
      WHERE ir."archivedAt" IS NULL
        AND ir.tahun = $1
      ORDER BY ir."updatedAt" DESC, ir.id DESC
      LIMIT $2
      OFFSET $3
    `;
    const results = await prisma.$queryRawUnsafe(
      query,
      Number(tahun),
      safeLimit,
      offset
    );
    return { results, method: "browse", total, page: safePage, limit: safeLimit };
  }

  const countQuery = `
    SELECT COUNT(*)::int AS total
    FROM "IdentifikasiRisiko" ir
    WHERE ir."archivedAt" IS NULL
  `;
  const [{ total }] = await prisma.$queryRawUnsafe<Array<{ total: number }>>(
    countQuery
  );

  const query = `
    ${SELECT_FIELDS},
    0::float AS similarity
    ${FROM_JOINS}
    WHERE ir."archivedAt" IS NULL
    ORDER BY ir."updatedAt" DESC, ir.id DESC
    LIMIT $1
    OFFSET $2
  `;
  const results = await prisma.$queryRawUnsafe(query, safeLimit, offset);
  return { results, method: "browse", total, page: safePage, limit: safeLimit };
}

async function doTextSearch(
  searchText: string,
  tahun: number | undefined,
  limit: number,
  page: number
) {
  const { safeLimit, safePage, offset } = normalizePaging(limit, page);
  const searchPattern = `%${searchText}%`;

  const hasTrgm = await prisma.$queryRaw<
    Array<{ exists: boolean }>
  >`SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') as exists`;

  if (hasTrgm?.[0]?.exists) {
    // Use parameterized query with pg_trgm similarity
    if (tahun) {
      const countQuery = `
        SELECT COUNT(*)::int AS total
        FROM "IdentifikasiRisiko" ir
        WHERE ir."archivedAt" IS NULL
          AND ir.tahun = $2
          AND (
            similarity(ir.risiko, $1) > 0.05
            OR similarity(COALESCE(ir.penyebab, ''), $1) > 0.05
            OR similarity(COALESCE(ir.dampak, ''), $1) > 0.05
            OR ir.risiko ILIKE $3
            OR ir.penyebab ILIKE $3
            OR ir.dampak ILIKE $3
          )
      `;
      const [{ total }] = await prisma.$queryRawUnsafe<Array<{ total: number }>>(
        countQuery,
        searchText,
        Number(tahun),
        searchPattern
      );

      const query = `
        ${SELECT_FIELDS},
        GREATEST(
          similarity(ir.risiko, $1),
          similarity(COALESCE(ir.penyebab, ''), $1),
          similarity(COALESCE(ir.dampak, ''), $1)
        ) AS similarity
        ${FROM_JOINS}
        WHERE ir."archivedAt" IS NULL
          AND ir.tahun = $2
          AND (
            similarity(ir.risiko, $1) > 0.05
            OR similarity(COALESCE(ir.penyebab, ''), $1) > 0.05
            OR similarity(COALESCE(ir.dampak, ''), $1) > 0.05
            OR ir.risiko ILIKE $3
            OR ir.penyebab ILIKE $3
            OR ir.dampak ILIKE $3
          )
        ORDER BY similarity DESC
        LIMIT $4
        OFFSET $5
      `;
      const results = await prisma.$queryRawUnsafe(
        query,
        searchText,
        Number(tahun),
        searchPattern,
        safeLimit,
        offset
      );
      return { results, method: "trgm", total, page: safePage, limit: safeLimit };
    } else {
      const countQuery = `
        SELECT COUNT(*)::int AS total
        FROM "IdentifikasiRisiko" ir
        WHERE ir."archivedAt" IS NULL
          AND (
            similarity(ir.risiko, $1) > 0.05
            OR similarity(COALESCE(ir.penyebab, ''), $1) > 0.05
            OR similarity(COALESCE(ir.dampak, ''), $1) > 0.05
            OR ir.risiko ILIKE $2
            OR ir.penyebab ILIKE $2
            OR ir.dampak ILIKE $2
          )
      `;
      const [{ total }] = await prisma.$queryRawUnsafe<Array<{ total: number }>>(
        countQuery,
        searchText,
        searchPattern
      );

      const query = `
        ${SELECT_FIELDS},
        GREATEST(
          similarity(ir.risiko, $1),
          similarity(COALESCE(ir.penyebab, ''), $1),
          similarity(COALESCE(ir.dampak, ''), $1)
        ) AS similarity
        ${FROM_JOINS}
        WHERE ir."archivedAt" IS NULL
          AND (
          similarity(ir.risiko, $1) > 0.05
          OR similarity(COALESCE(ir.penyebab, ''), $1) > 0.05
          OR similarity(COALESCE(ir.dampak, ''), $1) > 0.05
          OR ir.risiko ILIKE $2
          OR ir.penyebab ILIKE $2
          OR ir.dampak ILIKE $2
        )
        ORDER BY similarity DESC
        LIMIT $3
        OFFSET $4
      `;
      const results = await prisma.$queryRawUnsafe(
        query,
        searchText,
        searchPattern,
        safeLimit,
        offset
      );
      return { results, method: "trgm", total, page: safePage, limit: safeLimit };
    }
  }

  // Fallback to plain ILIKE without pg_trgm
  if (tahun) {
    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM "IdentifikasiRisiko" ir
      WHERE ir."archivedAt" IS NULL
        AND (
        ir.risiko ILIKE $1
        OR ir.penyebab ILIKE $1
        OR ir.dampak ILIKE $1
      )
      AND ir.tahun = $2
    `;
    const [{ total }] = await prisma.$queryRawUnsafe<Array<{ total: number }>>(
      countQuery,
      searchPattern,
      Number(tahun)
    );

    const query = `
      ${SELECT_FIELDS},
      0::float AS similarity
      ${FROM_JOINS}
      WHERE ir."archivedAt" IS NULL
        AND (
        ir.risiko ILIKE $1
        OR ir.penyebab ILIKE $1
        OR ir.dampak ILIKE $1
      )
      AND ir.tahun = $2
      ORDER BY ir.id DESC
      LIMIT $3
      OFFSET $4
    `;
    const results = await prisma.$queryRawUnsafe(
      query,
      searchPattern,
      Number(tahun),
      safeLimit,
      offset
    );
    return { results, method: "text", total, page: safePage, limit: safeLimit };
  } else {
    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM "IdentifikasiRisiko" ir
      WHERE ir."archivedAt" IS NULL
        AND (
        ir.risiko ILIKE $1
        OR ir.penyebab ILIKE $1
        OR ir.dampak ILIKE $1
      )
    `;
    const [{ total }] = await prisma.$queryRawUnsafe<Array<{ total: number }>>(
      countQuery,
      searchPattern
    );

    const query = `
      ${SELECT_FIELDS},
      0::float AS similarity
      ${FROM_JOINS}
      WHERE ir."archivedAt" IS NULL
        AND (
        ir.risiko ILIKE $1
        OR ir.penyebab ILIKE $1
        OR ir.dampak ILIKE $1
      )
      ORDER BY ir.id DESC
      LIMIT $2
      OFFSET $3
    `;
    const results = await prisma.$queryRawUnsafe(
      query,
      searchPattern,
      safeLimit,
      offset
    );
    return { results, method: "text", total, page: safePage, limit: safeLimit };
  }
}

export async function GET(request: NextRequest) {
  try {
    const ipAddress = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown";
    const userAgent = request.headers.get("user-agent") || "unknown";
    const isAllowed = await checkPermission("identifikasi-risiko", "read", { ipAddress, userAgent });
    if (!isAllowed) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const searchParams = request.nextUrl.searchParams;
    const limit = Number(searchParams.get("limit") || 20);
    const page = Number(searchParams.get("page") || 1);
    const tahunParam = searchParams.get("tahun");
    const tahun = tahunParam ? Number(tahunParam) : undefined;

    const initialRisks = await getInitialRisks(tahun, limit, page);
    return NextResponse.json(initialRisks);
  } catch (e: any) {
    console.error("Initial bank risiko load error:", e);
    return NextResponse.json(
      { error: "Failed to load bank risiko" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { query, limit = 20, page = 1, tahun } = body;

    const ipAddress = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown";
    const userAgent = request.headers.get("user-agent") || "unknown";
    const isAllowed = await checkPermission("identifikasi-risiko", "read", { ipAddress, userAgent });
    if (!isAllowed) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    if (!query || typeof query !== "string" || query.trim().length === 0) {
      const initialRisks = await getInitialRisks(tahun, limit, page);
      return NextResponse.json(initialRisks);
    }

    const searchText = query.trim();

    const hasPgvector = await prisma.$queryRaw<
      Array<{ exists: boolean }>
    >`SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector') as exists`;

    let semanticUnavailableReason: SemanticUnavailableReason | undefined;

    if (hasPgvector?.[0]?.exists) {
      try {
        const hasEmbeddings = await prisma.$queryRaw<
          Array<{ count: bigint }>
        >`
          SELECT COUNT(*) as count
          FROM risk_embeddings re
          JOIN "IdentifikasiRisiko" ir ON ir.id = re.identifikasi_risiko_id
          WHERE ir."archivedAt" IS NULL
        `;

        if (Number(hasEmbeddings[0].count) > 0) {
          const queryEmbedding = await generateEmbedding(searchText, "query");
          const queryVectorStr = `[${queryEmbedding.join(",")}]`;
          const { safeLimit, safePage, offset } = normalizePaging(limit, page);

          const countQuery = tahun
            ? `
              SELECT COUNT(*)::int AS total
              FROM risk_embeddings re
              JOIN "IdentifikasiRisiko" ir ON ir.id = re.identifikasi_risiko_id
              WHERE ir."archivedAt" IS NULL
                AND ir.tahun = $1
            `
            : `
              SELECT COUNT(*)::int AS total
              FROM risk_embeddings re
              JOIN "IdentifikasiRisiko" ir ON ir.id = re.identifikasi_risiko_id
              WHERE ir."archivedAt" IS NULL
            `;
          const [{ total }] = tahun
            ? await prisma.$queryRawUnsafe<Array<{ total: number }>>(
                countQuery,
                Number(tahun)
              )
            : await prisma.$queryRawUnsafe<Array<{ total: number }>>(countQuery);

          let results: any[];
          if (tahun) {
            const query = `
              ${SELECT_FIELDS},
              1 - (re.embedding <=> $1::vector) AS similarity
              ${FROM_JOINS}
              JOIN risk_embeddings re ON re.identifikasi_risiko_id = ir.id
          WHERE ir."archivedAt" IS NULL
            AND ir.tahun = $2
              ORDER BY similarity DESC
              LIMIT $3
              OFFSET $4
            `;
            results = await prisma.$queryRawUnsafe(
              query,
              queryVectorStr,
              Number(tahun),
              safeLimit,
              offset
            );
          } else {
            const query = `
              ${SELECT_FIELDS},
              1 - (re.embedding <=> $1::vector) AS similarity
              ${FROM_JOINS}
              JOIN risk_embeddings re ON re.identifikasi_risiko_id = ir.id
              WHERE ir."archivedAt" IS NULL
              ORDER BY similarity DESC
              LIMIT $2
              OFFSET $3
            `;
            results = await prisma.$queryRawUnsafe(
              query,
              queryVectorStr,
              safeLimit,
              offset
            );
          }

          return NextResponse.json({
            results,
            method: "semantic",
            total,
            page: safePage,
            limit: safeLimit,
          });
        }
        semanticUnavailableReason = "no_embeddings";
      } catch (e: any) {
        console.error("Semantic search failed, falling back:", e.message);
        semanticUnavailableReason =
          e?.status === 401 || String(e?.message ?? "").includes("UNAUTHENTICATED")
            ? "embedding_auth_failed"
            : "embedding_failed";
      }
    } else {
      semanticUnavailableReason = "pgvector_unavailable";
    }

    const textResult = await doTextSearch(searchText, tahun, limit, page);
    return NextResponse.json({ ...textResult, semanticUnavailableReason });
  } catch (e: any) {
    console.error("Search error:", e);
    return NextResponse.json(
      { error: "Search failed" },
      { status: 500 }
    );
  }
}
