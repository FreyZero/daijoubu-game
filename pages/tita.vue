<script setup lang="ts">
/* /tita — content lives in utils/titaContent.ts, the page itself in components/tita/Page.vue */
import { TITA } from '~/utils/titaContent'

definePageMeta({
  layout: false,
  // CLOSED for now → anyone opening /tita gets a 404. Delete this middleware line to reopen the page.
  middleware: () => abortNavigation(createError({ statusCode: 404, statusMessage: 'Page Not Found' })),
})
</script>

<template>
  <TitaPage :content="TITA" ns="tita" gacha-key="tita-gacha-v1" />
</template>
