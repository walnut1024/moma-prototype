<template>
  <e-drawer :model-value="Boolean(page) && workspaceState.canManageOrganization" transfer
    :title="text('组织及成员', 'Organization and members')"
    :width="920" @update:model-value="shown => { if (!shown) emit('close') }">
    <div class="workspace-ui sample-directory">
      <template v-if="page && workspaceState.canManageOrganization">
        <nav class="departments" :aria-label="text('组织架构', 'Departments')">
          <button type="button" :aria-pressed="!department" @click="department = ''">{{ text('全部成员', 'All members') }}</button>
          <button v-for="item in departments" :key="item.id" type="button" :aria-pressed="department === item.id"
            :style="{ paddingInlineStart: 12 + item.depth * 14 + 'px' }" @click="department = item.id">
            {{ item.name }}
          </button>
        </nav>
        <section class="members">
          <div class="filters">
            <e-input v-model="query" clearable icon="search" :placeholder="text('搜索成员姓名', 'Search by name')"
              :aria-label="text('搜索成员姓名', 'Search by name')" />
            <e-select v-model="role" transfer :aria-label="text('筛选角色', 'Filter by role')">
              <e-option value="" :label="text('全部角色', 'All roles')" />
              <e-option v-for="name in roles" :key="name" :value="name" :label="name" />
            </e-select>
          </div>
          <e-table :data="filtered" :columns="columns">
            <template #member="{ row }">
              <button type="button" class="member" @click="selected = row">{{ row.name }}</button>
            </template>
            <template #empty>{{ text('暂无符合条件的成员', 'No matching members') }}</template>
          </e-table>
          <e-modal :model-value="Boolean(selected)" transfer :title="text('成员详情', 'Member details')" :width="440"
            @update:model-value="selected = null">
            <dl v-if="selected" class="profile">
              <div><dt>{{ text('姓名', 'Name') }}</dt><dd>{{ selected.name }}</dd></div>
              <div><dt>{{ text('成员 ID', 'Member ID') }}</dt><dd>{{ selected.id }}</dd></div>
              <div v-for="column in columns.slice(1)" :key="column.key">
                <dt>{{ column.title }}</dt><dd>{{ selected[column.key] || '—' }}</dd>
              </div>
            </dl>
            <template #footer><e-button @click="selected = null">{{ text('关闭', 'Close') }}</e-button></template>
          </e-modal>
        </section>
      </template>
    </div>
  </e-drawer>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { workspaceState } from './workspaceNavigation'

const props = defineProps({ page: String })
const emit = defineEmits(['close'])
const { locale } = useI18n()
const text = (zh, en) => locale.value.startsWith('en') ? en : zh
const organization = computed(() => workspaceState.value.organization)
const members = computed(() => organization.value.members)
const roles = computed(() => [...new Set(members.value.map(row => row.role))])
const columns = computed(() => [
  { title: text('成员', 'Member'), slot: 'member', minWidth: 110 },
  { title: text('所属部门', 'Department'), key: 'departmentName', minWidth: 130 },
  { title: text('管理角色', 'Role'), key: 'role', minWidth: 115 },
  { title: text('成员状态', 'Status'), key: 'status', minWidth: 100 }
])
const department = ref('')
const role = ref('')
const query = ref('')
const selected = ref(null)
watch(() => props.page, () => {
  department.value = role.value = query.value = ''
  selected.value = null
})
const departments = computed(() => {
  const tree = organization.value.departments
  const branches = (parentId, parents) => tree.filter(item => item.parentId === parentId).flatMap(item => {
    const path = [...parents, item.id]
    return [{ ...item, path, depth: parents.length }, ...branches(item.id, path)]
  })
  return branches(null, [])
})
const filtered = computed(() => {
  const ids = new Set(departments.value.filter(item => item.path.includes(department.value)).map(item => item.id))
  const search = query.value.trim().toLowerCase()
  return members.value.filter(row => (!department.value || ids.has(row.departmentId)) &&
    (!role.value || row.role === role.value) && row.name.toLowerCase().includes(search))
})
</script>

<style scoped>
.sample-directory { display: flex; gap: 20px; }
.departments { flex: 0 0 192px; display: grid; align-content: start; gap: 4px; border-right: 1px solid #e7edf7; padding-right: 12px; }
.sample-directory button { background: none; cursor: pointer; border: 0; font: inherit; text-align: start; }
.departments button { padding: 9px 12px; border-radius: 4px; color: inherit; }
.departments button:hover, .departments button[aria-pressed="true"] { background: #eef4ff; color: #1757c1; }
.members { flex: 1; min-width: 0; }
.filters { display: grid; grid-template-columns: minmax(140px, 1fr) 160px; gap: 12px; margin-bottom: 16px; }
.member { color: #1757c1; padding: 0; }
.profile { display: grid; gap: 16px; margin: 0; }
.profile div { display: grid; grid-template-columns: 108px 1fr; }
.profile dt { color: #657084; }
.profile dd { margin: 0; overflow-wrap: anywhere; }
@media (max-width: 700px) {
  .sample-directory { flex-direction: column; }
  .departments { flex: none; display: flex; flex-wrap: wrap; border-right: 0; }
}
</style>
