import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { ChildProfile, FamilyMember } from "../data/types";

interface GlobalAuthState {
  isBootstrapped: boolean;
  isSessionExpired: boolean;
  isAuthenticated: boolean;
  user: FamilyMember | null;
  activeChild: ChildProfile | null;
}

const initialState: GlobalAuthState = {
  isBootstrapped: false,
  isSessionExpired: false,
  isAuthenticated: false,
  user: null,
  activeChild: null,
};

const globalAuthSlice = createSlice({
  name: "globalAuth",
  initialState,
  reducers: {
    setAuthBootstrapped: (state, action: PayloadAction<boolean>) => {
      state.isBootstrapped = action.payload;
    },
    setSessionExpired: (state, action: PayloadAction<boolean>) => {
      state.isSessionExpired = action.payload;
      if (action.payload) {
        state.isAuthenticated = false;
        state.user = null;
        state.activeChild = null;
      }
    },
    setAuthenticatedUser: (
      state,
      action: PayloadAction<{ user: FamilyMember; activeChild?: ChildProfile | null }>
    ) => {
      state.isAuthenticated = true;
      state.isSessionExpired = false;
      state.user = action.payload.user;
      if (action.payload.activeChild !== undefined) {
        state.activeChild = action.payload.activeChild;
      }
    },
    setActiveChild: (state, action: PayloadAction<ChildProfile | null>) => {
      state.activeChild = action.payload;
    },
    resetGlobalAuth: (state) => {
      state.isSessionExpired = false;
      state.isAuthenticated = false;
      state.user = null;
      state.activeChild = null;
    },
  },
});

export const {
  setAuthBootstrapped,
  setSessionExpired,
  setAuthenticatedUser,
  setActiveChild,
  resetGlobalAuth,
} = globalAuthSlice.actions;

export default globalAuthSlice.reducer;

