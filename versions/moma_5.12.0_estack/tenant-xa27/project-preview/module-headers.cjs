const headerImport = "import PreviewModuleHeader from '@workspace/ModuleHeader.vue'"

function addHeaderComponent(source, insert) {
  return insert(source, '<script setup>', '<script setup>\n' + headerImport)
}

// Leave existing slot controls and page logic in place when replacing a page's heading.
function moduleHeaderSource(relative, readSource, insert) {
  switch (relative) {
    case 'src/views/console/components/global/newHeader.vue': {
      const withComponent = addHeaderComponent(readSource(), insert)
      const header = [
        '  <PreviewModuleHeader v-if="previewPage" :page="previewPage" :description="desc">',
        '    <template v-if="$slots.right" #actions>',
        '      <slot name="right" />',
        '    </template>',
        '  </PreviewModuleHeader>',
        '  <div v-else class="new-header">'
      ].join('\n')
      const entry = insert(withComponent, '  <div class="new-header">', header)
      return insert(entry, 'const route = useRoute()', [
        'const route = useRoute()',
        "const modulePages = ['statisticsList', 'callLog', 'smartRouteList']",
        'const previewPage = computed(() => {',
        "  if (route.name === 'workspace' && route.params.view === 'keys') return 'apiKeyManage'",
        "  return modulePages.includes(route.name) ? route.name : ''",
        '})'
      ].join('\n'))
    }
    case 'src/views/console/orderManage/orderList.vue':
      return replaceSection(addHeaderComponent(readSource(), insert), '      <template #header>', '      </template>', [
        '      <template #header>',
        '        <PreviewModuleHeader page="orderManageList" :description="$t(\'orderManage.subtitle\')" />',
        ''
      ].join('\n'), relative)
    case 'src/views/console/apiKeyManage/index.vue':
      return replaceSection(addHeaderComponent(readSource(), insert), '    <div class="info-card xa-surface">', '    <div class="api-key-content xa-surface">', [
        '    <PreviewModuleHeader page="apiKeyManage" :description="$t(\'apiKeyManage.description\')" />',
        '',
        ''
      ].join('\n'), relative)
    case 'src/views/console/tokenCalculator/index.vue':
      return replaceSection(addHeaderComponent(readSource(), insert), '    <div class="token-calculator-header xa-surface">', '    <div class="token-calculator-content">', [
        '    <PreviewModuleHeader page="tokenCalculator" :description="$t(\'tokenCalculator.subtitle\')" />',
        ''
      ].join('\n'), relative)
    default:
      return undefined
  }
}

function replaceSection(source, startMarker, endMarker, replacement, relative) {
  const start = source.indexOf(startMarker)
  const end = source.indexOf(endMarker, start + startMarker.length)
  if (start === -1 || end === -1) throw new Error('Module header markup missing: ' + relative)
  return source.slice(0, start) + replacement + source.slice(end)
}

module.exports = { moduleHeaderSource }
