import { useContext } from 'react';
import { ChannelLanguageContext } from '../components/admin-ui-context';
import { displayLabel } from '../display-label.mjs';
import { channelEnglish } from './admin-english.mjs';

export { channelEnglish, ChannelLanguageContext };
const chinese = label => label;
export const useChannelText = () => useContext(ChannelLanguageContext) ? channelEnglish : chinese;
const englishLabel = (name, detail) => displayLabel(name, detail, true);
export const useDisplayLabel = () => useContext(ChannelLanguageContext) ? englishLabel : displayLabel;
