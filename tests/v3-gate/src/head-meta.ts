// Shim: the reference's src/head-meta.json is kit v3's kit.json headMeta here.
import { getKit } from '../../../src/kits';
export default getKit('v3', { includeDrafts: true })!.headMeta!;
