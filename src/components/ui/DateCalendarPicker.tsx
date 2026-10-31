import { Calendar, ChevronLeft, ChevronRight } from "lucide-react-native";
import React, { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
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
  years = [2023, 2024, 2025, 2026],
  showAgeBanner = true,
  bannerPrefix = "Born",
}: DateCalendarPickerProps) {
  const { year, monthIndex, day } = value;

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

  const clampDay = (targetYear: number, targetMonth: number, currentDay: number) => {
    const maxDays = new Date(targetYear, targetMonth + 1, 0).getDate();
    return Math.min(currentDay, maxDays);
  };

  const handlePrevMonth = () => {
    triggerHaptic("selection");
    const nextMonth = monthIndex === 0 ? 11 : monthIndex - 1;
    const nextYear = monthIndex === 0 ? year - 1 : year;
    onChange({
      year: nextYear,
      monthIndex: nextMonth,
      day: clampDay(nextYear, nextMonth, day),
    });
  };

  const handleNextMonth = () => {
    triggerHaptic("selection");
    const nextMonth = monthIndex === 11 ? 0 : monthIndex + 1;
    const nextYear = monthIndex === 11 ? year + 1 : year;
    onChange({
      year: nextYear,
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

  const liveAgeLabel = useMemo(
    () => computeExactAgeShortLabel(year, monthIndex, day),
    [year, monthIndex, day]
  );

  return (
    <View>
      <View className="rounded-3xl border border-stone-line bg-surface p-5 shadow-sm">
        {/* Month & Year Header + Navigation Arrows */}
        <View className="mb-4 flex-row items-center justify-between">
          <Pressable
            onPress={() => {
              const currentIdx = years.indexOf(year);
              const nextYr =
                currentIdx >= 0
                  ? years[(currentIdx + 1) % years.length]
                  : years[0];
              handleSelectYear(nextYr);
            }}
            className="flex-row items-center"
          >
            <Text className="font-sans-bold text-base text-ink">
              {MONTHS[monthIndex]} {year}
            </Text>
            <ChevronRight
              size={16}
              color={ArchiveColors.ochre}
              style={{ marginLeft: 4 }}
            />
          </Pressable>

          <View className="flex-row items-center">
            <Pressable
              onPress={handlePrevMonth}
              className="mr-3 h-8 w-8 items-center justify-center rounded-full bg-sand"
            >
              <ChevronLeft size={16} color={ArchiveColors.ink} />
            </Pressable>
            <Pressable
              onPress={handleNextMonth}
              className="h-8 w-8 items-center justify-center rounded-full bg-sand"
            >
              <ChevronRight size={16} color={ArchiveColors.ochre} />
            </Pressable>
          </View>
        </View>

        {/* Quick Year Pills */}
        <View className="mb-4 flex-row justify-between">
          {years.map((yr) => {
            const activeYr = year === yr;
            return (
              <Pressable
                key={yr}
                onPress={() => handleSelectYear(yr)}
                className={`mx-1 flex-1 items-center rounded-lg border py-1.5 ${
                  activeYr
                    ? "border-ochre bg-ochre-soft"
                    : "border-transparent bg-canvas"
                }`}
              >
                <Text
                  className={`font-mono text-xs ${
                    activeYr ? "font-bold text-ochre" : "text-ink-secondary"
                  }`}
                >
                  {yr}
                </Text>
              </Pressable>
            );
          })}
        </View>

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
              return <View key={`empty_${idx}`} className="h-10 w-[14.28%]" />;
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

