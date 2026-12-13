import type { ImageSourcePropType } from 'react-native';
import { mockImageUri } from './mockApi';
import { requireMockMode } from './mockConfig';

export function mockImageSource(uri: string): ImageSourcePropType {
  requireMockMode();
  const local = mockImageUri(uri) ?? uri;
  if (/^(file:\/\/|content:\/\/|ph:\/\/|blob:)/i.test(local)) return { uri: local };
  // The repository has branding assets, but no room/meal photography. Use an honest local placeholder.
  return require('../../assets/images/icon.png') as ImageSourcePropType;
}
