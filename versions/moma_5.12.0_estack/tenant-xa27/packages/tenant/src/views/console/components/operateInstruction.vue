<template>
  <div class="train-instruction">
    <div
      class="hide"
      @click="hideInstruction"
    >
      {{ $t('consoleComponents.instruction.hide') }}
      <e-icon
        type="hide"
        size="14"
      ></e-icon>
    </div>
    <div
      v-for="item in instructionList"
      :key="item.num"
      :class="item.type"
    >
      <InstructionStep
        :name="item.name"
        :num="item.num"
        :img="item.img"
        v-if="item.type === 'step'"
      />
      <div
        class="ellipsis-dots"
        v-else
      >
        <li
          v-for="(i, index) in [...Array(5)]"
          :key="index"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import InstructionStep from './instructionStep.vue'
const props = defineProps({
  instructionList: Array
})
const emit = defineEmits(['hide'])
const hideInstruction = () => {
  emit('hide')
}
</script>

<style scoped lang="scss">
.train-instruction {
  background: #fff;
  padding: 20px 100px;
  display: flex;
  height: 220px;
  position: relative;
  margin-bottom: 10px;
  .step {
    width: calc((100% - 300px) / 4);
  }
  .ellipsis {
    width: 100px;
  }
  .hide {
    position: absolute;
    top: 10px;
    right: 10px;
    width: auto;
    cursor: pointer;
    color: #555;
    &:hover {
      color: #337dff;
    }
  }
  .ellipsis-dots {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 100%;
    li {
      width: 5px;
      height: 5px;
      background-color: #337dff;
      border-radius: 50%;
      margin-right: 10px;
      &:last-child {
        margin-right: 0;
      }
    }
  }
}
</style>
