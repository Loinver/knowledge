<script setup lang="ts">
import { computed } from 'vue'

import { iconPaths } from '../../../src/components/icons'

const props = withDefaults(defineProps<{ name: string; size?: number }>(), { size: 18 })
const paths: Record<string, string> = {
  ...iconPaths,
  search: 'M10.8 18a7.2 7.2 0 1 0 0-14.4 7.2 7.2 0 0 0 0 14.4ZM16 16l5 5',
  plus: 'M12 5v14M5 12h14',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  back: 'M20 12H4m6-6-6 6 6 6',
  check: 'm5 12 4 4L19 6',
  warning: 'm12 3 10 18H2L12 3Zm0 5v6m0 3v.1',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-14v5l3 2',
  filter: 'M3 5h18l-7 8v6l-4 2v-8L3 5Z',
  grid: 'M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z',
  list: 'M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1',
  refresh: 'M20 7v5h-5m-11 5v-5h5M5 7a8 8 0 0 1 13-2l2 2M4 17l2 2a8 8 0 0 0 13-2',
  more: 'M4 12h1m6 0h1m6 0h1',
  edit: 'm14 5 5 5M4 20l5-1L21 7l-5-5L4 14v6Z',
  external: 'M14 3h7v7m0-7L10 14M10 4H4v16h16v-6',
  copy: 'M9 9h11v11H9zM15 9V4H4v11h5',
  expand: 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',
  panel: 'M3 4h18v16H3zM15 4v16',
  minus: 'M5 12h14',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  link: 'm9 15 6-6M7 14l-3 3a4 4 0 0 0 6 5l4-4m-4-8 4-4a4 4 0 0 1 6 5l-3 3',
  file: 'M14 3H4v18h16V9l-6-6Zm0 0v6h6M8 14h8m-8 3h6',
  folder: 'M3 6V4h6l3 3h9v13H3V6Z',
  code: 'm8 6-6 6 6 6m8-12 6 6-6 6m-3-14-2 16',
}
const path = computed(() => paths[props.name] || paths.ontology)
</script>
<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.6"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="path" />
  </svg>
</template>
