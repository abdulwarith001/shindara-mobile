import { NativeTabs } from "expo-router/native-tabs";
import React from "react";
import { ArchiveColors } from "../../constants/theme";

export default function NativeTabsLayout() {
  return (
    <NativeTabs tintColor={ArchiveColors.ochre}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "house", selected: "house.fill" }} />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="capture" role="search" prominent>
        <NativeTabs.Trigger.Label>Add</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "plus.circle", selected: "plus.circle.fill" }} />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="archive">
        <NativeTabs.Trigger.Label>More</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "ellipsis", selected: "ellipsis.circle.fill" }} />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
