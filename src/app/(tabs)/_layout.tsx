import { NativeTabs } from "expo-router/native-tabs";
import React from "react";
import { ArchiveColors } from "../../constants/theme";

export default function NativeTabsLayout() {
  return (
    <NativeTabs tintColor={ArchiveColors.ochre}>
      <NativeTabs.Trigger name="home">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "house", selected: "house.fill" }}
          md={{ default: "home", selected: "home" }}
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="capture" role="search" prominent>
        <NativeTabs.Trigger.Label>Add</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "plus.circle", selected: "plus.circle.fill" }}
          md={{ default: "add_circle", selected: "add_circle" }}
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="archive">
        <NativeTabs.Trigger.Label>More</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "ellipsis", selected: "ellipsis.circle.fill" }}
          md={{ default: "more_horiz", selected: "more_horiz" }}
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
