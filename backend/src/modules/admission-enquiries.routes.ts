import { Router } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../config/supabase";
import { requireAuth } from "../middleware/requireAuth";

const router = Router();

router.use(requireAuth);

const enquirySchema = z.object({
  student_name: z.string().trim().min(1).max(160),
  parent_name: z.string().trim().min(1).max(160),
  phone: z.string().trim().min(5).max(30),
  email: z.string().trim().email().or(z.literal("")).optional(),
  category: z.enum(["Regular", "Competitive Exam Courses"]),
  previous_school: z.string().max(200).optional().default(""),
  class_applied: z.string().max(80).optional().default(""),
  course_name: z.string().max(160).optional().default(""),
  source: z.string().max(120).optional().default(""),
  notes: z.string().max(5000).optional().default(""),
});

const patchSchema = enquirySchema.partial().extend({
  status: z
    .enum(["new", "contacted", "interested", "converted", "rejected"])
    .optional(),
});

function accountId(req: any): string {
  return req.auth.accountId;
}

function sendError(res: any, error: unknown) {
  console.error("[Admission Enquiries]", error);
  return res.status(500).json({
    error: "Something went wrong while processing the admission enquiry.",
  });
}

// GET: list all enquiries belonging to the signed-in account.
router.get("/", async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from("admission_enquiries")
      .select("*")
      .eq("account_id", accountId(req))
      .order("created_at", { ascending: false });

    if (error) throw error;
    return res.json(data || []);
  } catch (error) {
    return sendError(res, error);
  }
});

// POST: create an enquiry.
router.post("/", async (req, res) => {
  try {
    const input = enquirySchema.parse(req.body);

    if (input.category === "Regular" && !input.class_applied.trim()) {
      return res.status(400).json({
        error: "Please enter the class applying for.",
      });
    }

    if (
      input.category === "Competitive Exam Courses" &&
      !input.course_name.trim()
    ) {
      return res.status(400).json({
        error: "Please enter the competitive exam course.",
      });
    }

    const normalizedClassApplied =
      input.category === "Regular" ? input.class_applied.trim() || null : null;
    const normalizedCourseName =
      input.category === "Competitive Exam Courses"
        ? input.course_name.trim() || null
        : null;

    const { data, error } = await supabaseAdmin
      .from("admission_enquiries")
      .insert({
        account_id: accountId(req),
        student_name: input.student_name.trim(),
        parent_name: input.parent_name.trim(),
        phone: input.phone.trim(),
        email: input.email?.trim() || null,

        // New admission form fields
        category: input.category,
        previous_school: input.previous_school.trim() || null,
        class_applied: normalizedClassApplied,
        course_name: normalizedCourseName,
        source: input.source.trim() || null,
        notes: input.notes || null,

        // Keep legacy fields synchronized
        admission_category: input.category,
        interested_class: normalizedClassApplied,

        status: "new",
      })
      .select("*")
      .single();

    if (error) {
      console.error("[Admission Enquiries]", error);
      throw error;
    }

    return res.status(201).json({
      success: true,
      message: "Admission enquiry saved successfully.",
      data,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: "Please check the enquiry details.",
        details: error.flatten(),
      });
    }
    return sendError(res, error);
  }
});

// PATCH: update an enquiry or link it to a newly created student.
router.patch("/:id", async (req, res) => {
  try {
    const account = accountId(req);
    const input = patchSchema.parse(req.body);

    const update: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (input.student_name !== undefined) {
      update.student_name = input.student_name.trim();
    }

    if (input.parent_name !== undefined) {
      update.parent_name = input.parent_name.trim();
    }

    if (input.phone !== undefined) {
      update.phone = input.phone.trim();
    }

    if (input.email !== undefined) {
      update.email = input.email.trim() || null;
    }

    if (input.category !== undefined) {
      update.category = input.category;
      update.admission_category = input.category;
    }

    if (input.previous_school !== undefined) {
      update.previous_school = input.previous_school.trim() || null;
    }

    if (input.class_applied !== undefined) {
      const normalizedClass = input.class_applied.trim() || null;
      update.class_applied = normalizedClass;
      update.interested_class = normalizedClass;
    }

    if (input.course_name !== undefined) {
      update.course_name = input.course_name.trim() || null;
    }

    if (input.source !== undefined) {
      update.source = input.source.trim() || null;
    }

    if (input.notes !== undefined) {
      update.notes = input.notes || null;
    }

    if (input.status !== undefined) {
      update.status = input.status;
    }

    const studentId = req.body.student_id;

    if (studentId !== undefined) {
      if (typeof studentId !== "string") {
        return res.status(400).json({ error: "Invalid student ID." });
      }

      const { data: student, error: studentError } = await supabaseAdmin
        .from("students")
        .select("id")
        .eq("id", studentId)
        .eq("account_id", account)
        .maybeSingle();

      if (studentError) throw studentError;
      if (!student) {
        return res.status(404).json({ error: "Student not found." });
      }

      update.student_id = studentId;
      update.status = "converted";
    }

    const { data, error } = await supabaseAdmin
      .from("admission_enquiries")
      .update(update)
      .eq("id", req.params.id)
      .eq("account_id", account)
      .select("*")
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({ error: "Enquiry not found." });
    }

    return res.json(data);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: "Please check the submitted details.",
        details: error.flatten(),
      });
    }
    return sendError(res, error);
  }
});

// DELETE: delete an enquiry from this account.
router.delete("/:id", async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from("admission_enquiries")
      .delete()
      .eq("id", req.params.id)
      .eq("account_id", accountId(req))
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({ error: "Enquiry not found." });
    }

    return res.json({ success: true });
  } catch (error) {
    return sendError(res, error);
  }
});

export default router;