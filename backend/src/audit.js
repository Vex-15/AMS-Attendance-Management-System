import { randomUUID } from "node:crypto";
import { AuditModel, StudentModel, TeacherModel, UserModel } from "./models.js";
const MAX_ENTRIES = 500;
async function resolveActor(actorId) {
  if (!actorId) return { id: "system", name: "System", role: "system" };
  const user = await UserModel.findById(actorId).select("name role").lean();
  if (user) return { id: user._id, name: user.name, role: user.role };
  const teacher = await TeacherModel.findById(actorId).select("userId").lean();
  if (teacher) {
    const teacherUser = await UserModel.findById(teacher.userId).select("name").lean();
    return { id: teacher._id, name: teacherUser?.name || "Faculty", role: "teacher" };
  }
  const student = await StudentModel.findById(actorId).select("userId").lean();
  if (student) {
    const studentUser = await UserModel.findById(student.userId).select("name").lean();
    return { id: student._id, name: studentUser?.name || "Student", role: "student" };
  }
  return { id: actorId, name: "Unknown user", role: "system" };
}
async function recordAudit({
  action,
  summary,
  actorId,
  targetId,
  metadata
}) {
  try {
    const actor = await resolveActor(actorId);
    await AuditModel.create({
      _id: `audit-${randomUUID()}`,
      action,
      summary,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      targetId,
      metadata,
      at: /* @__PURE__ */ new Date()
    });
    const total = await AuditModel.estimatedDocumentCount();
    if (total > MAX_ENTRIES) {
      const stale = await AuditModel.find().sort({ at: 1 }).limit(total - MAX_ENTRIES).select("_id").lean();
      if (stale.length > 0) {
        await AuditModel.deleteMany({ _id: { $in: stale.map((entry) => entry._id) } });
      }
    }
  } catch (error) {
    console.error("[ams] Failed to write audit entry:", error);
  }
}
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function serialize(entry) {
  return {
    id: entry._id,
    action: entry.action,
    summary: entry.summary,
    actorId: entry.actorId,
    actorName: entry.actorName,
    actorRole: entry.actorRole,
    targetId: entry.targetId,
    metadata: entry.metadata,
    at: entry.at
  };
}
async function listAudit({ limit = 25, offset = 0, action, query }) {
  const search = query?.trim() ?? "";
  const filter = {};
  if (action) filter.action = action;
  if (search) {
    const pattern = new RegExp(escapeRegExp(search), "i");
    filter.$or = [{ summary: pattern }, { actorName: pattern }, { action: pattern }, { targetId: pattern }];
  }
  const safeLimit = Math.min(Math.max(limit, 1), 100);
  const safeOffset = Math.max(offset, 0);
  const [entries, total, actions] = await Promise.all([
    AuditModel.find(filter).sort({ at: -1 }).skip(safeOffset).limit(safeLimit).lean(),
    AuditModel.countDocuments(filter),
    AuditModel.distinct("action")
  ]);
  return {
    entries: entries.map(serialize),
    total,
    actions: actions.sort()
  };
}
export {
  listAudit,
  recordAudit,
  resolveActor
};
