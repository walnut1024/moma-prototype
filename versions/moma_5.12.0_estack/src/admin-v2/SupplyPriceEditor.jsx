import { catalogueMoneyDisplay } from './provider-catalogue-pricing';

export const itemMoney = item => item?.amount == null ? '待配置' : `${item.currency || 'CNY'} ${catalogueMoneyDisplay(item.amount)}`;
