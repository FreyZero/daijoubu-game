<script setup lang="ts">
/* /tita — content lives in utils/titaContent.ts, the page itself in components/tita/Page.vue */
import { TITA } from '~/utils/titaContent'

definePageMeta({ layout: false })
</script>

<template>
  <TitaPage :content="TITA" ns="tita" gacha-key="tita-gacha-v1" />
</template>
