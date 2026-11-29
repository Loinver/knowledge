<script setup lang="ts">
import {
  BookOpen,
  Boxes,
  Braces,
  ChevronRight,
  Database,
  GitBranch,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Network,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  UserRound,
  X,
} from '@lucide/vue'
import { type Component, computed } from 'vue'

import type { IconName } from '@/components/icons'

/** Preserve the icon-name contract while using the design's Lucide vocabulary. */
const props = withDefaults(defineProps<{ name: IconName; size?: number }>(), { size: 18 })
const icons: Record<IconName, Component> = {
  close: X,
  dashboard: LayoutDashboard,
  ontology: Boxes,
  modeling: GitBranch,
  book: BookOpen,
  datasource: Database,
  extraction: Braces,
  graph: Network,
  governance: ShieldCheck,
  system: SlidersHorizontal,
  account: UserRound,
  logout: LogOut,
  menu: Menu,
  sun: Sun,
  moon: Moon,
  globe: Globe,
  chevron: ChevronRight,
}
const icon = computed(() => icons[props.name])
</script>

<template>
  <component
    :is="icon"
    :size="props.size"
    :stroke-width="1.7"
    aria-hidden="true"
    focusable="false"
  />
</template>
