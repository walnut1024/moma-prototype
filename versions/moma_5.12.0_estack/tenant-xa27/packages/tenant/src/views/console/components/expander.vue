<template>
  <div
    class="expander"
    @mousedown="startDrag"
  ></div>
</template>
<script setup>
import { ref } from 'vue'
const emit = defineEmits(['heightChange'])
const props = defineProps({
  footerHeight: {
    type: Number,
    default: 293
  }
})
// 记录鼠标状态和初始位置
const isDragging = ref(false)
const startY = ref(0)
const startHeight = ref(props.footerHeight)
const MIN_HEIGHT = props.footerHeight
const MAX_HEIGHT = window.innerHeight - 130

// 鼠标按下时开始拖动
const startDrag = (e) => {
  isDragging.value = true
  startY.value = e.clientY
  startHeight.value = props.footerHeight
  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup', stopDrag)
}

// 鼠标移动时调整高度
const onMouseMove = (e) => {
  if (!isDragging.value) return
  const deltaY = startY.value - e.clientY
  const height = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, startHeight.value + deltaY))
  emit('heightChange', height)
}

// 鼠标松开时结束拖动
const stopDrag = () => {
  isDragging.value = false
  document.removeEventListener('mousemove', onMouseMove)
  document.removeEventListener('mouseup', stopDrag)
}
</script>

<style scoped lang="scss">
.expander {
  width: 100%;
  height: 4px;
  cursor: n-resize;
}
</style>
