<template>
  <svg
    :class="svgClass"
    :style="svgStyle"
    aria-hidden="true"
  >
    <use :xlink:href="iconName" />
  </svg>
</template>

<script>
export default {
  name: 'SvgIcon',
  props: {
    // svg 图标名称，对应 src/icons 目录下的 svg 文件名
    name: {
      type: String,
      required: true
    },
    // 追加的自定义类名
    className: {
      type: String,
      default: ''
    },
    // 图标颜色
    color: {
      type: String,
      default: ''
    },
    // 图标宽度，数字时默认单位 px
    width: {
      type: [String, Number],
      default: 16
    },
    // 图标高度，数字时默认单位 px
    height: {
      type: [String, Number],
      default: 16
    }
  },
  computed: {
    iconName() {
      return `#icon-${this.name}`
    },
    svgClass() {
      return this.className ? `svg-icon ${this.className}` : 'svg-icon'
    },
    svgStyle() {
      const formatSize = (val) => (typeof val === 'number' ? `${val}px` : val)
      const style = {
        width: formatSize(this.width),
        height: formatSize(this.height)
      }
      if (this.color) {
        // 通过 CSS 变量注入颜色，避免内联 color 样式导致外部（如 hover）无法覆盖
        style['--svg-icon-color'] = this.color
      }
      return style
    }
  }
}
</script>

<style scoped>
.svg-icon {
  display: inline-block;
  vertical-align: -0.15em;
  color: var(--svg-icon-color, currentColor);
  fill: currentColor;
  overflow: hidden;
}
</style>
