import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import { ReportModel, type ReportLean } from "@/lib/models/report";
import { FeedbackModel, type FeedbackLean } from "@/lib/models/feedback";
import { serializeReport, serializeFeedback } from "@/lib/serializers";
import { toSafeCsv } from "@/lib/csv";
import { handleApiError, jsonOk, HttpError } from "@/lib/api/errors";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAdmin } from "@/lib/auth/guard";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const rateLimitError = enforceRateLimit(request, "reports:get", 60, 60_000);
    if (rateLimitError) return rateLimitError;

    const { id } = await params;
    if (!Types.ObjectId.isValid(id)) {
      throw new HttpError(400, "Invalid report ID format.", "INVALID_ID");
    }

    await connectToDatabase();

    const report = await ReportModel.findById(id).lean<ReportLean>();
    if (!report) {
      throw new HttpError(404, "Report not found.", "NOT_FOUND");
    }

    const { searchParams } = new URL(request.url);
    const exportFormat = searchParams.get("export");

    // Fetch supporting feedback
    const supportingFeedbackRecords = report.supportingFeedbackIds?.length
      ? await FeedbackModel.find({
          _id: { $in: report.supportingFeedbackIds },
        }).lean<FeedbackLean[]>()
      : [];

    if (exportFormat === "csv") {
      const csvRows: Array<Record<string, string>> = [
        { Section: "REPORT_META", Key: "Title", Value: report.title },
        { Section: "REPORT_META", Key: "Type", Value: report.type },
        {
          Section: "REPORT_META",
          Key: "Date Range",
          Value: `${report.dateRange.from.toISOString().slice(0, 10)} to ${report.dateRange.to.toISOString().slice(0, 10)}`,
        },
        { Section: "REPORT_META", Key: "Analysis Mode", Value: report.analysisMode },
        { Section: "REPORT_META", Key: "Created At", Value: report.createdAt.toISOString() },
        { Section: "EXECUTIVE_SUMMARY", Key: "Overview", Value: report.summary },
        {
          Section: "SENTIMENT",
          Key: "Positive",
          Value: String(report.sentimentBreakdown.positive),
        },
        {
          Section: "SENTIMENT",
          Key: "Negative",
          Value: String(report.sentimentBreakdown.negative),
        },
        { Section: "SENTIMENT", Key: "Neutral", Value: String(report.sentimentBreakdown.neutral) },
      ];

      (report.keyFindings || []).forEach((finding, idx) => {
        csvRows.push({
          Section: "KEY_FINDING",
          Key: `Finding #${idx + 1}: ${finding.title}`,
          Value: finding.detail,
        });
      });

      (report.complaints || []).forEach((complaint, idx) => {
        csvRows.push({
          Section: "COMPLAINT",
          Key: `Complaint #${idx + 1}`,
          Value: complaint,
        });
      });

      (report.customerNeeds || []).forEach((need, idx) => {
        csvRows.push({
          Section: "CUSTOMER_NEED",
          Key: `Need #${idx + 1}`,
          Value: need,
        });
      });

      (report.recommendations || []).forEach((rec, idx) => {
        csvRows.push({
          Section: "RECOMMENDATION",
          Key: `Recommendation #${idx + 1}`,
          Value: rec,
        });
      });

      supportingFeedbackRecords.forEach((f, idx) => {
        csvRows.push({
          Section: "SUPPORTING_EVIDENCE",
          Key: `Feedback #${idx + 1} (${f.source}, ${f.sentiment || "unclassified"})`,
          Value: f.text,
        });
      });

      const csvContent = toSafeCsv(csvRows);
      const safeFilename = `report-${report.type}-${id.slice(-6)}.csv`;

      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${safeFilename}"`,
        },
      });
    }

    return jsonOk({
      report: serializeReport(report),
      supportingFeedback: supportingFeedbackRecords.map(serializeFeedback),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const rateLimitError = enforceRateLimit(request, "reports:delete", 30, 60_000);
    if (rateLimitError) return rateLimitError;

    const { id } = await params;
    if (!Types.ObjectId.isValid(id)) {
      throw new HttpError(400, "Invalid report ID format.", "INVALID_ID");
    }

    await connectToDatabase();

    const report = await ReportModel.findById(id);
    if (!report) {
      throw new HttpError(404, "Report not found.", "NOT_FOUND");
    }

    await ReportModel.deleteOne({ _id: id });

    return jsonOk({ success: true, message: "Report deleted successfully." });
  } catch (error) {
    return handleApiError(error);
  }
}
