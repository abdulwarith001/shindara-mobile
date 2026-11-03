/**
 * Backend-Aligned Data Contracts for Shindara's 20-Year Life Archive
 * Matches MongoDB / Mongoose schemas.
 */

export type ArchivistRole = "dad" | "mom" | "guardian";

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
  roleTitle: "Father" | "Mother" | "Guardian";
  shortLabel: "Dad" | "Mom" | "Guardian";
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
  relationshipType?: RelationshipType;
  gender: ChildGender;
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
    role: ArchivistRole;
    roleTitle: "Father" | "Mother" | "Guardian";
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
    role: ArchivistRole;
    roleTitle: "Father" | "Mother" | "Guardian";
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
