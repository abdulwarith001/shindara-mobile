/**
 * Backend-Aligned Data Contracts for Shindara's 20-Year Life Archive
 * Matches MongoDB / Mongoose schemas.
 */

export type ArchivistRole = string;

export type MomentKind = "text" | "quote" | "audio" | "image" | "video";

export interface AgeAtCapture {
  years: number;
  months: number;
  days: number;
  totalDays: number;
  formatted: string;
  narrative: string;
}

export interface FamilyMember {
  _id: string;
  name: string;
  role: ArchivistRole;
  roleTitle: string;
  roleLabel?: string;
  shortLabel?: string;
  email: string;
  joinedAt: string;
  avatarUri?: string;
  avatarUrl?: string;
  isPrimary?: boolean;
  accessLevel?: "full" | "contributor" | "viewer";
}

export type FamilyInviteRole =
  | "co_parent"
  | "grandparent"
  | "family_member"
  | "beneficiary";

export interface PendingFamilyInvite {
  _id: string;
  name?: string;
  email?: string;
  role: FamilyInviteRole;
  roleLabel: string;
  childIds: string[];
  childNames: string[];
  sentAt: string;
  inviteCode: string;
  isUsed?: boolean;
  claimedBy?: string;
}

export type RelationshipType =
  | "child"
  | "partner"
  | "friend"
  | "family"
  | "self";

export type ChildGender = "girl" | "boy" | "female" | "male" | "other";

export interface ChildPronouns {
  subject: "she" | "he";
  subjectCapitalized: "She" | "He";
  object: "her" | "him";
  objectCapitalized: "Her" | "Him";
  possessive: "her" | "his";
  possessiveCapitalized: "Her" | "His";
}

export function getChildPronouns(gender: ChildGender = "girl"): ChildPronouns {
  if (gender === "boy" || gender === "male") {
    return {
      subject: "he",
      subjectCapitalized: "He",
      object: "him",
      objectCapitalized: "Him",
      possessive: "his",
      possessiveCapitalized: "His",
    };
  }
  return {
    subject: "she",
    subjectCapitalized: "She",
    object: "her",
    objectCapitalized: "Her",
    possessive: "her",
    possessiveCapitalized: "Her",
  };
}

export interface ChildProfile {
  _id: string;
  firstName: string;
  originalFirstName?: string;
  relationshipType?: RelationshipType;
  gender: ChildGender;
  subjectRoleLabel?: string;
  creatorRoleLabel?: string;
  viewerRoleLabel?: string;
  memberRoleLabels?: Record<string, string>;
  birthDate: {
    year: number;
    monthIndex: number; // 0-indexed (6 = July)
    day: number;
    isoDate: string;
  };
  coverVolumeTitle?: string;
  createdAt: string;
  avatarUri?: string;
  avatarUrl?: string;
  userAccessRole?: "creator" | "co_parent" | "contributor" | "viewer" | "beneficiary";
  creator?:
    | {
        _id: string;
        name: string;
        email: string;
        roleLabel?: string;
        avatarUrl?: string;
      }
    | string;
  archivistIds?: Array<{
    _id: string;
    name: string;
    email: string;
    roleLabel?: string;
    avatarUrl?: string;
  }>;
  contributorIds?: Array<{
    _id: string;
    name: string;
    email: string;
    roleLabel?: string;
    avatarUrl?: string;
  }>;
  viewerIds?: Array<{
    _id: string;
    name: string;
    email: string;
    roleLabel?: string;
    avatarUrl?: string;
  }>;
  beneficiaryId?:
    | {
        _id: string;
        name: string;
        email: string;
        roleLabel?: string;
        avatarUrl?: string;
      }
    | string;
  isReadOnly?: boolean;
}

export function getReciprocalPartnerRole(
  subjectRole?: string | null,
  subjectGender?: ChildGender | null
): string {
  const normalized = (subjectRole || "").trim();
  switch (normalized) {
    case "Girlfriend":
      return "Boyfriend";
    case "Boyfriend":
      return "Girlfriend";
    case "Wife":
      return "Husband";
    case "Husband":
      return "Wife";
    case "Fiancée":
      return "Fiancé";
    case "Fiancé":
      return "Fiancée";
    case "Partner":
      return "Partner";
    default:
      if (subjectGender === "girl" || subjectGender === "female") {
        return "Boyfriend";
      }
      if (subjectGender === "boy" || subjectGender === "male") {
        return "Girlfriend";
      }
      return "Partner";
  }
}

export function inferGenderFromRoleLabel(
  roleLabel?: string | null,
  fallback: ChildGender = "girl"
): ChildGender {
  const normalized = (roleLabel || "").trim();
  if (
    normalized === "Girlfriend" ||
    normalized === "Wife" ||
    normalized === "Fiancée" ||
    normalized === "Mother" ||
    normalized === "Daughter"
  ) {
    return "girl";
  }
  if (
    normalized === "Boyfriend" ||
    normalized === "Husband" ||
    normalized === "Fiancé" ||
    normalized === "Father" ||
    normalized === "Son"
  ) {
    return "boy";
  }
  if (normalized === "Partner") {
    return "other";
  }
  return fallback;
}

export function getSubjectRoleLabel(child?: ChildProfile | null): string {
  if (!child) return "Child";
  if (child.subjectRoleLabel && child.subjectRoleLabel.trim()) {
    return child.subjectRoleLabel.trim();
  }
  const rel = child.relationshipType || "child";
  if (rel === "partner") {
    if (child.gender === "girl" || child.gender === "female") return "Girlfriend";
    if (child.gender === "boy" || child.gender === "male") return "Boyfriend";
    return "Partner";
  }
  if (rel === "friend") return "Best Friend";
  if (rel === "self") return "Myself";
  if (child.gender === "girl" || child.gender === "female") return "Daughter";
  if (child.gender === "boy" || child.gender === "male") return "Son";
  return "Child";
}

export function getKeepsakeBadgeLabel(child?: ChildProfile | null): string {
  if (!child) return "Keepsake";
  const rel = child.relationshipType || "child";
  const subjectRole = getSubjectRoleLabel(child);
  if (rel === "partner") {
    return subjectRole === "Partner" ? "Partner" : `Partner · ${subjectRole}`;
  }
  if (rel === "friend") {
    return subjectRole === "Friend" ? "Close Friend" : `Friend · ${subjectRole}`;
  }
  if (rel === "self") {
    return "Personal Keepsake";
  }
  return subjectRole;
}

export function getViewerRoleInKeepsake(
  child?: ChildProfile | null,
  user?: any
): string {
  if (child?.viewerRoleLabel && child.viewerRoleLabel.trim()) {
    return child.viewerRoleLabel.trim();
  }
  const uid = user?._id ? String(user._id) : "";
  if (uid && child?.memberRoleLabels?.[uid]) {
    return child.memberRoleLabels[uid];
  }
  const rel = child?.relationshipType || "child";
  const rawUserRole = String(
    user?.roleLabel || user?.roleTitle || ""
  ).trim();

  if (rel === "partner") {
    const partnerRoles = new Set([
      "Boyfriend",
      "Girlfriend",
      "Husband",
      "Wife",
      "Fiancé",
      "Fiancée",
      "Partner",
    ]);
    if (partnerRoles.has(rawUserRole)) return rawUserRole;
    return getReciprocalPartnerRole(getSubjectRoleLabel(child), child?.gender);
  }
  if (rel === "friend") {
    const friendRoles = new Set(["Best Friend", "Close Friend", "Friend"]);
    if (friendRoles.has(rawUserRole)) return rawUserRole;
    return "Best Friend";
  }
  if (rel === "self") {
    if (rawUserRole === "Author" || rawUserRole === "Myself") return rawUserRole;
    return "Author";
  }
  const parentRoles = new Set([
    "Father",
    "Mother",
    "Guardian",
    "Co-Parent",
    "Family",
  ]);
  if (parentRoles.has(rawUserRole)) return rawUserRole;
  return "Father";
}

export function formatRelationshipDurationBadge(
  formattedAge?: string | null,
  relationshipType?: RelationshipType | null
): string {
  if (!formattedAge || !formattedAge.trim()) return "";
  const rel = relationshipType || "child";
  if (rel === "self") return "";
  if (rel === "partner") return `${formattedAge} together`;
  if (rel === "friend") return `Friends · ${formattedAge}`;
  return `Age ${formattedAge}`;
}

export function getArchiveSubtitleForKeepsake(
  child?: ChildProfile | null
): string {
  const rel = child?.relationshipType || "child";
  const name = child?.firstName || "Keepsake";
  if (rel === "partner") return `Our Shared Story with ${name}`;
  if (rel === "friend") return `${name}’s Friendship Archive`;
  if (rel === "self") return `${name}’s Personal Journal`;
  return `${name}’s 20-Year Childhood Archive`;
}

export interface MomentItem {
  _id: string;
  memoryId: string;
  childId?: string;
  kind: MomentKind;
  caption?: string;
  textBody?: string;
  verbatimQuote?: string;
  quoteContext?: string;
  audioDurationSeconds?: number;
  waveformPeaks?: number[];
  assetKey?: "hero" | "connected";
  mediaKey?: string;
  mediaUrl?: string;
  mediaUri?: string;
  mediaSizeBytes?: number;
  mediaMimeType?: string;
  mediaWidth?: number;
  mediaHeight?: number;
  ageAtCapture: AgeAtCapture;
  capturedBy: {
    memberId: string;
    name: string;
    role: string;
    roleTitle: string;
  };
  occurredAt?: string;
  createdAt: string;
}

export interface MemoryNode {
  _id: string;
  childId: string;
  title: string;
  description?: string;
  locationName?: string;
  occurredAt: string;
  displayDate: string;
  ageAtCapture?: AgeAtCapture;
  capturedBy: {
    memberId: string;
    name: string;
    role: string;
    roleTitle: string;
  };
  moments: MomentItem[];
  isFavorite?: boolean;
  momentsCount?: number;
}

export interface MemoryEdge {
  _id: string;
  fromNodeId: string;
  toNodeId: string;
  relationship: string;
  relationshipLabel: string;
  createdAt: string;
}

export interface ConnectedMomentSummary {
  edgeId: string;
  relationship: string;
  relationshipLabel: string;
  node: MemoryNode;
}

export interface MilestoneItem {
  _id: string;
  title: string;
  category: "words" | "motor" | "firsts" | "experiences";
  ageLabel: string;
  occurredDate: string;
  note?: string;
}

export interface LifeBookVolume {
  volumeNumber: number;
  yearLabel: string;
  title: string;
  status: "completed" | "in_progress";
  memoryCount: number;
}

export interface TimeCapsuleLetter {
  _id: string;
  childId: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  title: string;
  milestone: string;
  unlockDate: string; // ISO date string
  content?: string | null; // Hidden if locked and caller is not author
  mediaUrl?: string | null;
  mediaKey?: string | null;
  mediaType?: "image" | "audio" | null;
  isLocked: boolean;
  isAuthor?: boolean;
  unlockedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}
