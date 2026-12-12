import { useContext } from 'react';
import { ChannelLanguageContext } from '../components/admin-ui-context';
import { channelEnglish } from './admin-english.mjs';

export { channelEnglish, ChannelLanguageContext };
const chinese = label => label;
export const useChannelText = () => useContext(ChannelLanguageContext) ? channelEnglish : chinese;
