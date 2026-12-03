<template>
  <div class="welcome">
    <div class="welcome-content">
      <div class="welcome-text">
        <h1>
          {{ $t('explore.newExperienceCenter.welcomeTitle') }} <span class="highlight">{{ $t('explore.newExperienceCenter.welcomeCenter') }}</span
          >{{ $t('explore.newExperienceCenter.welcomeSuffix') }}
        </h1>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.welcome {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;

  .welcome-content {
    display: flex;
    align-items: center;
    max-width: 800px;
    margin: 0 auto;

    .robot-icon {
      flex-shrink: 0;
      margin-right: 30px;
      img {
        width: 100px;
        height: 100px;
        object-fit: contain;
      }
    }

    .welcome-text {
      flex: 1;
      margin-top: 80px;
      display: flex;
      flex-direction: column;
      h1 {
        font-size: 28px;
        line-height: 38px;
        color: #1f1f21;
        font-weight: 600;
        margin-bottom: 30px;
        padding-inline: 12px;
        text-align: center;
        text-wrap: balance;

        .highlight {
          background: linear-gradient(to right, rgb(26, 106, 255), rgb(152, 28, 248));
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          font-weight: bold;
          padding: 0 2px;
        }
      }
    }
  }
}
</style>
