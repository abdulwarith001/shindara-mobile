import {
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
} from "lucide-react-native";
import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { ArchiveColors } from "../../constants/theme";
import { triggerHaptic } from "./Button";

export interface CalendarDateValue {
  year: number;
  /** 0-indexed month (0 = January, 6 = July, 11 = December) */
  monthIndex: number;
  day: number;
}

export interface DateCalendarPickerProps {
  value: CalendarDateValue;
  onChange: (next: CalendarDateValue) => void;
  years?: number[];
  showAgeBanner?: boolean;
  bannerPrefix?: string;
  minYear?: number;
  maxYear?: number;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

const DECADES = [
  { label: "2020s", start: 2020 },
  { label: "2010s", start: 2010 },
  { label: "2000s", start: 2000 },
  { label: "1990s", start: 1990 },
  { label: "1980s", start: 1980 },
  { label: "1970s", start: 1970 },
  { label: "1960s", start: 1960 },
  { label: "1950s & earlier", start: 1940 },
];

export function computeExactAgeShortLabel(
  year: number,
  monthIndex: number,
  day: number
): string {
  const birth = new Date(Date.UTC(year, monthIndex, day));
  const now = new Date();

  if (birth.getTime() > now.getTime()) {
    return "Arriving soon (Pre-birth)";
  }

  let years = now.getUTCFullYear() - birth.getUTCFullYear();
  let months = now.getUTCMonth() - birth.getUTCMonth();
  let days = now.getUTCDate() - birth.getUTCDate();

  if (days < 0) {
    months -= 1;
    const prevMonth = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0)
    );
    days += prevMonth.getUTCDate();
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const parts: string[] = [];
  if (years > 0) parts.push(`${years}y`);
  if (months > 0 || years > 0) parts.push(`${months}m`);
  parts.push(`${days}d`);
  return parts.join(" ");
}

export function DateCalendarPicker({
  value,
  onChange,
  years,
  showAgeBanner = true,
  bannerPrefix = "Born",
  minYear = 1930,
  maxYear = 2035,
}: DateCalendarPickerProps) {
  const { year, monthIndex, day } = value;

  // Mode: "days" for standard calendar, "yearMonth" for decade & month picker
  const [pickerMode, setPickerMode] = useState<"days" | "yearMonth">("days");

  // Decade selection in yearMonth mode (defaults to decade of selected year)
  const [selectedDecadeStart, setSelectedDecadeStart] = useState<number>(() => {
    return Math.floor(year / 10) * 10;
  });

  const [directYearInput, setDirectYearInput] = useState<string>("");

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(year, monthIndex, 1).getDay();
    const leadingEmpty = (firstDayOfMonth + 6) % 7;
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

    const cells: (number | null)[] = [];
    for (let i = 0; i < leadingEmpty; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push(d);
    }
    return cells;
  }, [year, monthIndex]);

  const clampDay = (
    targetYear: number,
    targetMonth: number,
    currentDay: number
  ) => {
    const maxDays = new Date(targetYear, targetMonth + 1, 0).getDate();
    return Math.min(currentDay, maxDays);
  };

  const handlePrevMonth = () => {
    triggerHaptic("selection");
    const nextMonth = monthIndex === 0 ? 11 : monthIndex - 1;
    const nextYear = monthIndex === 0 ? year - 1 : year;
    onChange({
      year: Math.max(minYear, nextYear),
      monthIndex: nextMonth,
      day: clampDay(nextYear, nextMonth, day),
    });
  };

  const handleNextMonth = () => {
    triggerHaptic("selection");
    const nextMonth = monthIndex === 11 ? 0 : monthIndex + 1;
    const nextYear = monthIndex === 11 ? year + 1 : year;
    onChange({
      year: Math.min(maxYear, nextYear),
      monthIndex: nextMonth,
      day: clampDay(nextYear, nextMonth, day),
    });
  };

  const handleSelectYear = (nextYear: number) => {
    triggerHaptic("selection");
    onChange({
      year: nextYear,
      monthIndex,
      day: clampDay(nextYear, monthIndex, day),
    });
  };

  const handleSelectMonth = (nextMonth: number) => {
    triggerHaptic("selection");
    onChange({
      year,
      monthIndex: nextMonth,
      day: clampDay(year, nextMonth, day),
    });
  };

  const handleDirectYearSubmit = () => {
    const parsed = parseInt(directYearInput.trim(), 10);
    if (!isNaN(parsed) && parsed >= minYear && parsed <= maxYear) {
      handleSelectYear(parsed);
      setSelectedDecadeStart(Math.floor(parsed / 10) * 10);
      setDirectYearInput("");
    }
  };

  const liveAgeLabel = useMemo(
    () => computeExactAgeShortLabel(year, monthIndex, day),
    [year, monthIndex, day]
  );

  // 10 years in selected decade
  const decadeYears = useMemo(() => {
    const list: number[] = [];
    for (let y = selectedDecadeStart; y <= selectedDecadeStart + 9; y += 1) {
      if (y >= minYear && y <= maxYear) {
        list.push(y);
      }
    }
    return list;
  }, [selectedDecadeStart, minYear, maxYear]);

  return (
    <View>
      <View className="rounded-3xl border border-stone-line bg-surface p-5 shadow-sm">
        {/* Top Header: Month & Year Title + Toggle or Arrows */}
        <View className="mb-4 flex-row items-center justify-between">
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => {
              triggerHaptic("medium");
              setPickerMode((prev) => (prev === "days" ? "yearMonth" : "days"));
            }}
            className="flex-row items-center rounded-xl bg-ochre-soft/60 px-3 py-1.5 border border-ochre/30"
          >
            <Text className="font-serif text-base font-semibold text-ink">
              {MONTHS[monthIndex]} {year}
            </Text>
            {pickerMode === "days" ? (
              <ChevronDown
                size={16}
                color={ArchiveColors.ochre}
                style={{ marginLeft: 6 }}
              />
            ) : (
              <ChevronUp
                size={16}
                color={ArchiveColors.ochre}
                style={{ marginLeft: 6 }}
              />
            )}
          </TouchableOpacity>

          {pickerMode === "days" ? (
            <View className="flex-row items-center">
              <Pressable
                onPress={handlePrevMonth}
                className="mr-2.5 h-8 w-8 items-center justify-center rounded-full bg-sand active:opacity-70"
              >
                <ChevronLeft size={16} color={ArchiveColors.ink} />
              </Pressable>
              <Pressable
                onPress={handleNextMonth}
                className="h-8 w-8 items-center justify-center rounded-full bg-sand active:opacity-70"
              >
                <ChevronRight size={16} color={ArchiveColors.ochre} />
              </Pressable>
            </View>
          ) : (
            <TouchableOpacity
              onPress={() => {
                triggerHaptic("light");
                setPickerMode("days");
              }}
              className="rounded-xl bg-ochre px-3 py-1.5 active:opacity-80"
            >
              <Text className="font-sans-bold text-xs text-cream">Done</Text>
            </TouchableOpacity>
          )}
        </View>

        {pickerMode === "yearMonth" ? (
          /* =============================================================== */
          /* YEAR & MONTH SELECTOR VIEW                                      */
          /* =============================================================== */
          <View>
            {/* Decade Quick Filters */}
            <Text className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-ink-secondary">
              Jump by Decade
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mb-3.5 -mx-1 flex-row"
            >
              {DECADES.map((dec) => {
                const isActive = selectedDecadeStart === dec.start;
                return (
                  <TouchableOpacity
                    key={dec.start}
                    onPress={() => {
                      triggerHaptic("selection");
                      setSelectedDecadeStart(dec.start);
                    }}
                    className={`mx-1 rounded-xl border px-3 py-1.5 ${
                      isActive
                        ? "border-ochre bg-ochre-soft"
                        : "border-stone-line bg-sand/50"
                    }`}
                  >
                    <Text
                      className={`font-sans text-xs ${
                        isActive ? "font-bold text-ochre" : "text-ink"
                      }`}
                    >
                      {dec.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Years in Selected Decade (Grid) */}
            <Text className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-ink-secondary">
              Year
            </Text>
            <View className="mb-3.5 flex-row flex-wrap gap-1.5">
              {decadeYears.map((yr) => {
                const isSelected = yr === year;
                return (
                  <TouchableOpacity
                    key={yr}
                    onPress={() => handleSelectYear(yr)}
                    className={`h-9 w-[18.2%] items-center justify-center rounded-xl border ${
                      isSelected
                        ? "border-ochre bg-ochre"
                        : "border-sand-border bg-canvas"
                    }`}
                  >
                    <Text
                      className={`font-mono text-xs font-semibold ${
                        isSelected ? "text-cream" : "text-ink"
                      }`}
                    >
                      {yr}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Quick Direct Year Input */}
            <View className="mb-4 flex-row items-center gap-2">
              <TextInput
                value={directYearInput}
                onChangeText={setDirectYearInput}
                placeholder="Or type year (e.g. 1995)"
                placeholderTextColor="#9C9488"
                keyboardType="numeric"
                maxLength={4}
                className="flex-1 rounded-xl border border-sand-border bg-canvas px-3 py-2 font-mono text-xs text-ink"
              />
              <TouchableOpacity
                onPress={handleDirectYearSubmit}
                disabled={!directYearInput.trim()}
                className={`rounded-xl px-3 py-2 ${
                  directYearInput.trim() ? "bg-ochre" : "bg-sand"
                }`}
              >
                <Text
                  className={`font-sans-bold text-xs ${
                    directYearInput.trim() ? "text-cream" : "text-ink-secondary"
                  }`}
                >
                  Set
                </Text>
              </TouchableOpacity>
            </View>

            {/* Months 4x3 Grid */}
            <Text className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-ink-secondary">
              Month
            </Text>
            <View className="flex-row flex-wrap gap-1.5">
              {SHORT_MONTHS.map((mName, mIdx) => {
                const isSelected = mIdx === monthIndex;
                return (
                  <TouchableOpacity
                    key={mName}
                    onPress={() => {
                      handleSelectMonth(mIdx);
                    }}
                    className={`h-9 w-[23.3%] items-center justify-center rounded-xl border ${
                      isSelected
                        ? "border-ochre bg-ochre"
                        : "border-sand-border bg-canvas"
                    }`}
                  >
                    <Text
                      className={`font-sans text-xs font-semibold ${
                        isSelected ? "text-cream" : "text-ink"
                      }`}
                    >
                      {mName}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : (
          /* =============================================================== */
          /* STANDARD DAY CALENDAR VIEW                                      */
          /* =============================================================== */
          <View>
            {/* Weekday Headers */}
            <View className="mb-2 flex-row justify-between">
              {WEEKDAYS.map((wd) => (
                <View key={wd} className="w-[13.5%] items-center">
                  <Text className="font-sans-semibold text-[10px] text-ink-muted">
                    {wd}
                  </Text>
                </View>
              ))}
            </View>

            {/* Days Grid */}
            <View className="flex-row flex-wrap">
              {calendarCells.map((dayNum, idx) => {
                if (dayNum === null) {
                  return (
                    <View key={`empty_${idx}`} className="h-10 w-[14.28%]" />
                  );
                }
                const isSelected = dayNum === day;
                return (
                  <Pressable
                    key={dayNum}
                    onPress={() => {
                      triggerHaptic("selection");
                      onChange({ year, monthIndex, day: dayNum });
                    }}
                    className="h-10 w-[14.28%] items-center justify-center"
                  >
                    <View
                      className={`h-9 w-9 items-center justify-center rounded-full ${
                        isSelected ? "bg-ochre" : "bg-transparent"
                      }`}
                    >
                      <Text
                        className={`font-sans-semibold text-sm ${
                          isSelected ? "text-cream" : "text-ink"
                        }`}
                      >
                        {dayNum}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      </View>

      {/* Exact Age Banner */}
      {showAgeBanner ? (
        <View className="mt-4 flex-row items-center justify-center rounded-2xl border border-stone-line bg-ochre-soft px-4 py-3">
          <Calendar size={16} color={ArchiveColors.ochre} />
          <Text className="ml-2 font-sans text-xs text-ink-secondary">
            {bannerPrefix}{" "}
            <Text className="font-sans-bold text-ink">
              {SHORT_MONTHS[monthIndex]} {day}, {year}
            </Text>{" "}
            · Exact age:{" "}
            <Text className="font-mono-medium text-ochre">{liveAgeLabel}</Text>
          </Text>
        </View>
      ) : null}
    </View>
  );
}
