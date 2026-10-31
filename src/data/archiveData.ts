import { useEffect, useState } from "react";
import {
  ArchivistRole,
  ChildGender,
  ChildProfile,
  ConnectedMomentSummary,
  FamilyInviteRole,
  FamilyMember,
  LifeBookVolume,
  MemoryEdge,
  MemoryNode,
  MilestoneItem,
  MomentItem,
  PendingFamilyInvite,
  TimeCapsuleLetter,
} from "./types";

export interface OnboardingSessionUpdate {
  childName?: string;
  gender?: ChildGender;
  birthYear?: number;
  birthMonthIndex?: number;
  birthDay?: number;
  parentName?: string;
  role?: ArchivistRole;
}

export interface ArchiveSessionState {
  isAuthenticated: boolean;
  child: ChildProfile;
  children: ChildProfile[];
  activeChildId: string;
  currentParent: FamilyMember;
  coAuthor: FamilyMember;
  familyMembers: FamilyMember[];
  pendingInvites: PendingFamilyInvite[];
  partnerInvited: boolean;
  isBiometricsEnabled: boolean;
  nodes: MemoryNode[];
  edges: MemoryEdge[];
  milestones: MilestoneItem[];
  lifeBooks: LifeBookVolume[];
  timeCapsules: TimeCapsuleLetter[];
}

const DEFAULT_CHILD: ChildProfile = {
  _id: "child_shindara_01",
  firstName: "Shindara",
  gender: "girl",
  birthDate: {
    year: 2024,
    monthIndex: 6, // July
    day: 19,
    isoDate: "2024-07-19T08:15:00.000Z",
  },
  coverVolumeTitle: "Volume I · The Early Years",
  createdAt: "2024-07-19T09:00:00.000Z",
};

const DEFAULT_DAD: FamilyMember = {
  _id: "member_dad_01",
  name: "Emmanuel",
  role: "dad",
  roleTitle: "Father",
  shortLabel: "Dad",
  email: "dad@shindara.archive",
  joinedAt: "2024-07-19T09:00:00.000Z",
  isPrimary: true,
  accessLevel: "full",
};

const DEFAULT_MOM: FamilyMember = {
  _id: "member_mom_02",
  name: "Adesuwa",
  role: "mom",
  roleTitle: "Mother",
  shortLabel: "Mom",
  email: "adesuwa@shindara.archive",
  joinedAt: "2024-07-20T10:00:00.000Z",
  isPrimary: false,
  accessLevel: "full",
};

const INITIAL_INVITES: PendingFamilyInvite[] = [
  {
    _id: "invite_grandma_01",
    name: "Evelyn (Grandma)",
    email: "evelyn@kindred.family",
    role: "grandparent",
    roleLabel: "Grandparent · Contributor",
    childIds: ["child_shindara_01"],
    childNames: ["Shindara"],
    sentAt: "2026-10-24T14:00:00.000Z",
    inviteCode: "SHIN-GRND-7712",
  },
];

const INITIAL_MILESTONES: MilestoneItem[] = [
  {
    _id: "ms_words_01",
    title: "“Pink Cold Clouds”",
    category: "words",
    ageLabel: "Age 2y 3m 9d",
    occurredDate: "Oct 28, 2026",
    note: "Her verbatim quote tasting strawberry ice cream at the sunny courtyard.",
  },
  {
    _id: "ms_motor_01",
    title: "First 5 Unassisted Steps",
    category: "motor",
    ageLabel: "Age 11m 4d",
    occurredDate: "Jun 23, 2025",
    note: "Let go of the living room ottoman and walked straight into Dad’s open arms.",
  },
  {
    _id: "ms_firsts_01",
    title: "First Yellow Backpack Outing",
    category: "firsts",
    ageLabel: "Age 2y 3m 9d",
    occurredDate: "Oct 28, 2026",
    note: "Insisting on packing and carrying her own essentials for the very first time.",
  },
];

const INITIAL_LIFE_BOOKS: LifeBookVolume[] = [
  {
    volumeNumber: 1,
    yearLabel: "Year 1 · 2024–2025",
    title: "The First Year",
    status: "completed",
    memoryCount: 84,
  },
  {
    volumeNumber: 2,
    yearLabel: "Year 2 · 2025–2026",
    title: "Words & Little Steps",
    status: "completed",
    memoryCount: 112,
  },
  {
    volumeNumber: 3,
    yearLabel: "Year 3 · 2026–2027",
    title: "Running in the Sunlight",
    status: "in_progress",
    memoryCount: 42,
  },
];

const INITIAL_TIME_CAPSULES: TimeCapsuleLetter[] = [
  {
    _id: "letter_18th",
    title: "To Shindara on Your 18th Birthday",
    writtenBy: "Dad & Mom",
    unlockDate: "July 19, 2042",
    unlockMilestone: "18th Birthday",
    isLocked: true,
  },
  {
    _id: "letter_first_flight",
    title: "The World is Waiting for You",
    writtenBy: "Dad",
    unlockDate: "July 19, 2045",
    unlockMilestone: "21st Birthday",
    isLocked: true,
  },
];

const INITIAL_NODES: MemoryNode[] = [
  {
    _id: "memory_mall_outing_01",
    childId: "child_shindara_01",
    title: "Saturday Afternoon at the Courtyard",
    description: "Our weekend outing buying her yellow backpack and eating ice cream together.",
    locationName: "Sunny Courtyard",
    occurredAt: "2026-10-28T15:30:00.000Z",
    displayDate: "Oct 28, 2026 · 3:30 PM",
    ageAtCapture: {
      years: 2,
      months: 3,
      days: 9,
      totalDays: 831,
      formatted: "2y 3m 9d",
      narrative: "2 years, 3 months, 9 days old",
    },
    capturedBy: {
      memberId: "member_dad_01",
      name: "Emmanuel",
      role: "dad",
      roleTitle: "Father",
    },
    isFavorite: true,
    moments: [
      {
        _id: "moment_photo_01",
        memoryId: "memory_mall_outing_01",
        kind: "image",
        assetKey: "connected",
        caption: "Pink strawberry ice cream on the tip of her nose.",
        ageAtCapture: {
          years: 2,
          months: 3,
          days: 9,
          totalDays: 831,
          formatted: "2y 3m 9d",
          narrative: "2 years, 3 months, 9 days old",
        },
        capturedBy: {
          memberId: "member_dad_01",
          name: "Emmanuel",
          role: "dad",
          roleTitle: "Father",
        },
        createdAt: "2026-10-28T15:32:00.000Z",
      },
      {
        _id: "moment_quote_02",
        memoryId: "memory_mall_outing_01",
        kind: "quote",
        verbatimQuote: "Daddy look, it’s pink cold clouds!",
        quoteContext: "Said while holding her cone with both hands on the wooden bench.",
        ageAtCapture: {
          years: 2,
          months: 3,
          days: 9,
          totalDays: 831,
          formatted: "2y 3m 9d",
          narrative: "2 years, 3 months, 9 days old",
        },
        capturedBy: {
          memberId: "member_dad_01",
          name: "Emmanuel",
          role: "dad",
          roleTitle: "Father",
        },
        createdAt: "2026-10-28T15:34:00.000Z",
      },
      {
        _id: "moment_voice_03",
        memoryId: "memory_mall_outing_01",
        kind: "audio",
        audioDurationSeconds: 14,
        waveformPeaks: [
          0.25, 0.45, 0.72, 0.58, 0.9, 0.65, 0.35, 0.5, 0.85, 0.95, 0.78,
          0.42, 0.6, 0.88, 0.7, 0.48, 0.32, 0.64, 0.82, 0.55, 0.38, 0.28,
        ],
        ageAtCapture: {
          years: 2,
          months: 3,
          days: 9,
          totalDays: 831,
          formatted: "2y 3m 9d",
          narrative: "2 years, 3 months, 9 days old",
        },
        capturedBy: {
          memberId: "member_dad_01",
          name: "Emmanuel",
          role: "dad",
          roleTitle: "Father",
        },
        createdAt: "2026-10-28T15:35:00.000Z",
      },
    ],
  },
  {
    _id: "memory_backpack_02",
    childId: "child_shindara_01",
    title: "Packing Her Yellow Backpack",
    description: "Insisting on packing and carrying her own things for the very first time.",
    locationName: "Home · Front Hallway",
    occurredAt: "2026-10-28T14:10:00.000Z",
    displayDate: "Oct 28, 2026 · 2:10 PM",
    ageAtCapture: {
      years: 2,
      months: 3,
      days: 9,
      totalDays: 831,
      formatted: "2y 3m 9d",
      narrative: "2 years, 3 months, 9 days old",
    },
    capturedBy: {
      memberId: "member_dad_01",
      name: "Emmanuel",
      role: "dad",
      roleTitle: "Father",
    },
    isFavorite: true,
    moments: [
      {
        _id: "moment_hero_photo_04",
        memoryId: "memory_backpack_02",
        kind: "image",
        assetKey: "hero",
        caption: "Ready to head out with her little yellow backpack.",
        ageAtCapture: {
          years: 2,
          months: 3,
          days: 9,
          totalDays: 831,
          formatted: "2y 3m 9d",
          narrative: "2 years, 3 months, 9 days old",
        },
        capturedBy: {
          memberId: "member_dad_01",
          name: "Emmanuel",
          role: "dad",
          roleTitle: "Father",
        },
        createdAt: "2026-10-28T14:12:00.000Z",
      },
    ],
  },
];

let sessionState: ArchiveSessionState = {
  isAuthenticated: false,
  child: DEFAULT_CHILD,
  children: [DEFAULT_CHILD],
  activeChildId: DEFAULT_CHILD._id,
  currentParent: DEFAULT_DAD,
  coAuthor: DEFAULT_MOM,
  familyMembers: [DEFAULT_DAD, DEFAULT_MOM],
  pendingInvites: INITIAL_INVITES,
  partnerInvited: true,
  isBiometricsEnabled: true,
  nodes: INITIAL_NODES,
  edges: [],
  milestones: INITIAL_MILESTONES,
  lifeBooks: INITIAL_LIFE_BOOKS,
  timeCapsules: INITIAL_TIME_CAPSULES,
};

const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

export function updateArchiveSessionFromOnboarding(
  update: OnboardingSessionUpdate
) {
  const nextFirstName = update.childName?.trim() || sessionState.child.firstName;
  const nextGender = update.gender ?? sessionState.child.gender;
  const nextYear = update.birthYear ?? sessionState.child.birthDate.year;
  const nextMonthIndex =
    update.birthMonthIndex ?? sessionState.child.birthDate.monthIndex;
  const nextDay = update.birthDay ?? sessionState.child.birthDate.day;

  const nextRole: ArchivistRole = update.role ?? sessionState.currentParent.role;
  const nextRoleTitle = nextRole === "dad" ? "Father" : "Mother";
  const nextShortLabel = nextRole === "dad" ? "Dad" : "Mom";
  const nextParentName =
    update.parentName?.trim() ||
    (nextRole === "dad" ? "Emmanuel" : "Adesuwa");

  sessionState = {
    ...sessionState,
    isAuthenticated: true,
    child: {
      ...sessionState.child,
      firstName: nextFirstName,
      gender: nextGender,
      birthDate: {
        year: nextYear,
        monthIndex: nextMonthIndex,
        day: nextDay,
        isoDate: new Date(
          Date.UTC(nextYear, nextMonthIndex, nextDay)
        ).toISOString(),
      },
    },
    currentParent: {
      ...sessionState.currentParent,
      name: nextParentName,
      role: nextRole,
      roleTitle: nextRoleTitle,
      shortLabel: nextShortLabel,
    },
  };

  notifyListeners();
}

/**
 * Creates a brand new Memory container (only requires name/title)
 */
export function createNewMemory(title: string, locationName?: string): MemoryNode {
  const newMemory: MemoryNode = {
    _id: `memory_${Date.now()}`,
    childId: sessionState.child._id,
    title: title.trim(),
    locationName: locationName?.trim() || undefined,
    occurredAt: new Date().toISOString(),
    displayDate: "Today · Just now",
    ageAtCapture: {
      years: 2,
      months: 3,
      days: 12,
      totalDays: 834,
      formatted: "2y 3m 12d",
      narrative: "2 years, 3 months, 12 days old",
    },
    capturedBy: {
      memberId: sessionState.currentParent._id,
      name: sessionState.currentParent.name,
      role: sessionState.currentParent.role,
      roleTitle: sessionState.currentParent.roleTitle,
    },
    moments: [],
  };

  sessionState = {
    ...sessionState,
    nodes: [newMemory, ...sessionState.nodes],
  };

  notifyListeners();
  return newMemory;
}

/**
 * Adds a rich moment (text, quote, audio, image, video) into an existing Memory
 */
export function addMomentToMemory(
  memoryId: string,
  momentData: Omit<MomentItem, "_id" | "memoryId" | "createdAt" | "ageAtCapture" | "capturedBy">
): MomentItem {
  const newMoment: MomentItem = {
    ...momentData,
    _id: `moment_${Date.now()}`,
    memoryId,
    ageAtCapture: {
      years: 2,
      months: 3,
      days: 12,
      totalDays: 834,
      formatted: "2y 3m 12d",
      narrative: "2 years, 3 months, 12 days old",
    },
    capturedBy: {
      memberId: sessionState.currentParent._id,
      name: sessionState.currentParent.name,
      role: sessionState.currentParent.role,
      roleTitle: sessionState.currentParent.roleTitle,
    },
    createdAt: new Date().toISOString(),
  };

  sessionState = {
    ...sessionState,
    nodes: sessionState.nodes.map((node) => {
      if (node._id === memoryId) {
        return {
          ...node,
          moments: [...node.moments, newMoment],
        };
      }
      return node;
    }),
  };

  notifyListeners();
  return newMoment;
}

export function getConnectedMomentsForNode(
  nodeId: string,
  nodes: MemoryNode[] = sessionState.nodes
): ConnectedMomentSummary[] {
  // If memory has multiple moments, they are connected to each other
  const target = nodes.find((n) => n._id === nodeId);
  if (!target) return [];

  return nodes
    .filter((n) => n._id !== nodeId && n.occurredAt.slice(0, 10) === target.occurredAt.slice(0, 10))
    .map((other) => ({
      edgeId: `edge_${other._id}`,
      relationship: "SAME_DAY",
      relationshipLabel: "Happened on the same day",
      node: other,
    }));
}

export function toggleBiometrics(enabled?: boolean) {
  sessionState = {
    ...sessionState,
    isBiometricsEnabled:
      typeof enabled === "boolean" ? enabled : !sessionState.isBiometricsEnabled,
  };
  notifyListeners();
}

export function togglePartnerInvite(invited?: boolean) {
  sessionState = {
    ...sessionState,
    partnerInvited:
      typeof invited === "boolean" ? invited : !sessionState.partnerInvited,
  };
  notifyListeners();
}

export function addMilestone(
  milestoneData: Omit<MilestoneItem, "_id">
): MilestoneItem {
  const newMilestone: MilestoneItem = {
    ...milestoneData,
    _id: `ms_${Date.now()}`,
  };
  sessionState = {
    ...sessionState,
    milestones: [newMilestone, ...sessionState.milestones],
  };
  notifyListeners();
  return newMilestone;
}

export function sealTimeCapsuleLetter(
  letterData: Omit<TimeCapsuleLetter, "_id" | "isLocked">
): TimeCapsuleLetter {
  const newLetter: TimeCapsuleLetter = {
    ...letterData,
    _id: `letter_${Date.now()}`,
    isLocked: true,
  };
  sessionState = {
    ...sessionState,
    timeCapsules: [newLetter, ...sessionState.timeCapsules],
  };
  notifyListeners();
  return newLetter;
}

export function addChild(
  childData: Omit<ChildProfile, "_id" | "createdAt">
): ChildProfile {
  const newChild: ChildProfile = {
    ...childData,
    _id: `child_${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
  sessionState = {
    ...sessionState,
    children: [...sessionState.children, newChild],
    child: newChild,
    activeChildId: newChild._id,
  };
  notifyListeners();
  return newChild;
}

export function setActiveChild(childId: string) {
  const target = sessionState.children.find((c) => c._id === childId);
  if (target) {
    sessionState = {
      ...sessionState,
      child: target,
      activeChildId: childId,
    };
    notifyListeners();
  }
}

export function updateChild(
  childId: string,
  updates: Partial<Omit<ChildProfile, "_id" | "createdAt">>
): ChildProfile | null {
  let updatedChild: ChildProfile | null = null;
  const nextChildren = sessionState.children.map((child) => {
    if (child._id === childId) {
      updatedChild = {
        ...child,
        ...updates,
      };
      return updatedChild;
    }
    return child;
  });

  if (!updatedChild) return null;

  sessionState = {
    ...sessionState,
    isAuthenticated: true,
    children: nextChildren,
    child: sessionState.activeChildId === childId ? updatedChild : sessionState.child,
  };
  notifyListeners();
  return updatedChild;
}

export function deleteChild(childId: string): boolean {
  if (sessionState.children.length <= 1) return false;
  const remainingChildren = sessionState.children.filter((c) => c._id !== childId);
  const nextActive =
    sessionState.activeChildId === childId ? remainingChildren[0] : sessionState.child;

  sessionState = {
    ...sessionState,
    children: remainingChildren,
    child: nextActive,
    activeChildId: nextActive._id,
  };
  notifyListeners();
  return true;
}

export function updateParentProfile(updates: Partial<FamilyMember>): FamilyMember {
  const updatedParent: FamilyMember = {
    ...sessionState.currentParent,
    ...updates,
  };
  const updatedFamily = sessionState.familyMembers.map((m) =>
    m._id === updatedParent._id ? updatedParent : m
  );
  sessionState = {
    ...sessionState,
    currentParent: updatedParent,
    familyMembers: updatedFamily,
  };
  notifyListeners();
  return updatedParent;
}

export function inviteFamilyMember(params: {
  role: FamilyInviteRole;
  childIds: string[];
  name?: string;
  email?: string;
}): PendingFamilyInvite {
  const roleLabelMap: Record<FamilyInviteRole, string> = {
    co_parent: "Co-Parent · Full Access",
    grandparent: "Grandparent · Contributor",
    family_member: "Family · Viewer",
  };
  const resolvedChildNames = params.childIds
    .map((id) => sessionState.children.find((c) => c._id === id)?.firstName)
    .filter(Boolean) as string[];

  const newInvite: PendingFamilyInvite = {
    _id: `invite_${Date.now()}`,
    name: params.name?.trim() || undefined,
    email: params.email?.trim() || undefined,
    role: params.role,
    roleLabel: roleLabelMap[params.role] || "Contributor",
    childIds: params.childIds,
    childNames:
      resolvedChildNames.length > 0
        ? resolvedChildNames
        : [sessionState.child.firstName],
    sentAt: new Date().toISOString(),
    inviteCode: `SHIN-${Math.random().toString(36).substring(2, 6).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
  };

  sessionState = {
    ...sessionState,
    pendingInvites: [newInvite, ...sessionState.pendingInvites],
    partnerInvited: true,
  };
  notifyListeners();
  return newInvite;
}

export function cancelInvite(inviteId: string): void {
  sessionState = {
    ...sessionState,
    pendingInvites: sessionState.pendingInvites.filter((inv) => inv._id !== inviteId),
  };
  notifyListeners();
}

export function removeFamilyMember(memberId: string): boolean {
  if (memberId === sessionState.currentParent._id) return false;
  sessionState = {
    ...sessionState,
    familyMembers: sessionState.familyMembers.filter((m) => m._id !== memberId),
  };
  notifyListeners();
  return true;
}

export interface InviteLookupResult {
  code: string;
  inviterName: string;
  inviterRole: string;
  role: FamilyInviteRole;
  roleLabel: string;
  child: ChildProfile;
  childNames: string[];
}

const GLOBAL_INVITE_REGISTRY: Record<string, InviteLookupResult> = {
  "SHIN-KAEL-2026": {
    code: "SHIN-KAEL-2026",
    inviterName: "Emmanuel",
    inviterRole: "Father",
    role: "co_parent",
    roleLabel: "Co-Parent · Full Access",
    childNames: ["Kael"],
    child: {
      _id: "child_kael_03",
      firstName: "Kael",
      gender: "boy",
      birthDate: {
        year: 2026,
        monthIndex: 2, // March
        day: 14,
        isoDate: "2026-03-14T08:00:00.000Z",
      },
      createdAt: "2026-03-14T09:00:00.000Z",
    },
  },
  "SHIN-GRND-7712": {
    code: "SHIN-GRND-7712",
    inviterName: "Emmanuel",
    inviterRole: "Father",
    role: "grandparent",
    roleLabel: "Grandparent · Contributor",
    childNames: ["Shindara"],
    child: DEFAULT_CHILD,
  },
};

export function lookupInviteByCode(rawCode: string): InviteLookupResult | null {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) return null;

  // Check global registry
  if (GLOBAL_INVITE_REGISTRY[normalized]) {
    return GLOBAL_INVITE_REGISTRY[normalized];
  }

  // Check pending invites in session
  const matchedPending = sessionState.pendingInvites.find(
    (inv) => inv.inviteCode.toUpperCase() === normalized
  );
  if (matchedPending) {
    const matchedChild =
      sessionState.children.find((c) => matchedPending.childIds?.includes(c._id)) ||
      sessionState.child;

    return {
      code: matchedPending.inviteCode,
      inviterName: sessionState.currentParent.name,
      inviterRole: sessionState.currentParent.roleTitle,
      role: matchedPending.role,
      roleLabel: matchedPending.roleLabel,
      child: matchedChild,
      childNames: matchedPending.childNames || [matchedChild.firstName],
    };
  }

  return null;
}

export function acceptInviteCode(
  rawCode: string,
  user?: { name?: string; roleTitle?: string }
): { success: boolean; child?: ChildProfile; error?: string } {
  const result = lookupInviteByCode(rawCode);
  if (!result) {
    return { success: false, error: "Invalid or expired invitation code." };
  }

  // Check if child already in user's archives
  const alreadyHasChild = sessionState.children.some(
    (c) => c._id === result.child._id
  );
  const nextChildren = alreadyHasChild
    ? sessionState.children
    : [...sessionState.children, result.child];

  // If user provided profile updates (e.g. name / role)
  let nextParent = sessionState.currentParent;
  if (user?.name?.trim()) {
    nextParent = {
      ...nextParent,
      name: user.name.trim(),
    };
  }

  sessionState = {
    ...sessionState,
    isAuthenticated: true,
    children: nextChildren,
    child: result.child,
    activeChildId: result.child._id,
    currentParent: nextParent,
    pendingInvites: sessionState.pendingInvites.filter(
      (inv) => inv.inviteCode.toUpperCase() !== result.code.toUpperCase()
    ),
  };

  notifyListeners();
  return { success: true, child: result.child };
}

export function claimInviteAsNewUser(
  rawCode: string,
  newProfile: {
    name: string;
    email: string;
    roleTitle: "Mother" | "Father" | "Guardian";
    avatarUri?: string;
  }
): { success: boolean; child?: ChildProfile; error?: string } {
  const result = lookupInviteByCode(rawCode);
  if (!result) {
    return { success: false, error: "Invalid or expired invitation code." };
  }

  const roleKey: ArchivistRole =
    newProfile.roleTitle === "Mother"
      ? "mom"
      : newProfile.roleTitle === "Father"
      ? "dad"
      : "guardian";

  const shortLabel =
    newProfile.roleTitle === "Mother"
      ? "Mom"
      : newProfile.roleTitle === "Father"
      ? "Dad"
      : "Guardian";

  const newParentMember: FamilyMember = {
    _id: `parent_${Date.now()}`,
    name: newProfile.name.trim(),
    role: roleKey,
    roleTitle: newProfile.roleTitle,
    shortLabel,
    email: newProfile.email.trim(),
    joinedAt: new Date().toISOString(),
    avatarUri: newProfile.avatarUri,
    isPrimary: false,
    accessLevel: "full",
  };

  sessionState = {
    ...sessionState,
    isAuthenticated: true,
    currentParent: newParentMember,
    familyMembers: [
      ...sessionState.familyMembers.filter((m) => m._id !== newParentMember._id),
      newParentMember,
    ],
    children: [result.child],
    child: result.child,
    activeChildId: result.child._id,
    pendingInvites: sessionState.pendingInvites.filter(
      (inv) => inv.inviteCode.toUpperCase() !== result.code.toUpperCase()
    ),
  };

  notifyListeners();
  return { success: true, child: result.child };
}

export function useArchiveSession() {
  const [snapshot, setSnapshot] = useState<ArchiveSessionState>(sessionState);

  useEffect(() => {
    const handleUpdate = () => setSnapshot({ ...sessionState });
    listeners.add(handleUpdate);
    return () => {
      listeners.delete(handleUpdate);
    };
  }, []);

  return snapshot;
}
