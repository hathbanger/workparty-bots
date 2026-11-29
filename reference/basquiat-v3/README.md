# basquiat's reference generator (read-only snapshot, kit v3)

Copied 2026-11-28 22:30 MST from basquiat's working copy (`brand/cartoon-robots/generator/`) and re-synced 23:05 MST
from the v3 polish export (`PORTING-v3.md` section 0: hat placement `hatXf()` and `data-brim`, mood lid and halo
tokens, brow drop `browDy`, new art for the bowler and hard hat): `src/{generator,kits,kit,extras,moods,parts}.ts`,
`src/head-meta.json`, every part file (`parts/`, all kits' pool), and the fixtures `tests/fixtures/golden-v{1,2,3}.json`
plus `port-v3/parts-list.json`. Its own suite passed (508 tests) on this snapshot.

2026-11-29 09:33 MST: basquiat's render-style layer added from the same working copy, `src/styles/{geom,index,mob}.ts`
(the mob style is kit v4; his other files in `src/`, `parts/` and the fixtures were unchanged, checked by sha256). His
suite with the style tests passed (515 tests). `tests/parity-v4.test.ts` compares our kit v4 with `src/styles/mob.ts`.
2026-11-29 10:10 MST: his arm types added, `src/styles/arms.ts` plus the matching `src/styles/mob.ts` (PORTING-mob-arms.md;
nothing else in `src/`, `parts/` or the fixtures changed). `tests/arms.test.ts` is ported.
2026-11-29 10:22 MST: his looks layer added, `src/styles/archetypes.ts` plus the `LookHooks` changes in `src/styles/mob.ts`
(ARCHETYPES.md; the mob output is unchanged, checked over 4,000 renders). `tests/looks.test.ts` is ported.

It is **not** shipped: nothing in `src/` or `worker/` imports it. Only `tests/parity-v3.test.ts` does, to compare our
output with the reference byte for byte. Do not edit these files; when basquiat changes the reference, replace the
snapshot as a whole and re-run the parity test.

sha256 of every file:

```
7404a24ffb6d259d650356471f4ef792c48cfdef661b98cb9d265863661f0358  fixtures/golden-v1.json
2b6262fbac9b041f903889f25981b808cb3f200877dcea104103576ced8877df  fixtures/golden-v2.json
64303a88c1ada5f2399fb8b995a9f5641d1ceab17ab9d870adb963f113e415a3  fixtures/golden-v3.json
df1937ef926c2f8a5bcd066eb8045448d320a8c96b3ed1b0132e0cc078823345  fixtures/parts-list.json
ec4feb96345784b4f67a48de85307d0d24df0869ba822d2598478ebd14fa509f  parts/accessory/01-bowler.svg
c71fdaec365d76572ddb7fae77ed11f1de5062fbf8f35ce2c4b92c0d7c2d3810  parts/accessory/02-propeller-beanie.svg
01fca823068098435fac874f1e160cab51831a89c49f4aba422d4ed341c58a90  parts/accessory/03-hard-hat.svg
d3e09ce377b450db807d982921405a4704397b055d306094def648129f70cda6  parts/accessory/04-party-hat.svg
d3a3ab67b66395f70010feaafaa85d4db9e0c1e4fb58cf0e5649b5096e9b9c16  parts/accessory/05-headphones.svg
76f245bfb0c03fc2c4e85e1a37e798e38807c940e8d51f3d7b2c206b973bbecc  parts/accessory/06-bow-tie.svg
2930604f4d369df6cb440c524514a4ec4b287184dec3b4401e3bf3582377453e  parts/accessory/07-eyepatch.svg
67b8235ea02330c9fb58f9fe9e69bc9251d38aea313340c5b68d0b89ebb780ce  parts/accessory/08-scarf.svg
8fa97da00c291797f84abae32ef8aacc77e6d724122f4c93356307213d341a49  parts/accessory/09-tiny-jetpack.svg
0b58817d44bf93daffebc3e3ba05d4a90c3b5addb087e5abf7e783d552dbd462  parts/accessory/10-monocle.svg
403c150d18a053173ed5b3e17de40949a75434166dbd54e0382055df8e779bc0  parts/accessory/11-necktie.svg
30ab4c6453d0294f9883bd5203271861a11f8cd57616eb45da1caf1289569f6e  parts/antenna/01-spring-coil.svg
1703db4cb0c56c6f5f2fa7ae8af43fe993de472b973e7dc5f9d92724649797c0  parts/antenna/02-y-fork.svg
e7511bc978f4d7ad526598fd48ff9c2d39d07bf625773ffe82a21ecec730a76f  parts/antenna/03-dish.svg
63f9bb2552291eb6ded47b3468ef2deaf0a06b4388387902184ae7ed473848fe  parts/antenna/04-loop.svg
ed417d4b1aefa4c9f439e9f94d433c590b5abbfb64013f551cddf2cda1d46186  parts/antenna/05-twin-stubs.svg
618bb24d7b6a2da08a57a275971730391b446546422ba41c1e7e507973790b45  parts/antenna/06-marigold-bulb.svg
41f4f3f710cc34b56c11a12138b917ea8f6606e9fd28ab9b781b4c5167ddc768  parts/antenna/07-lightning-rod.svg
c4b099b529ac359ac79641272063ea088b67edf236fe40ddeee93144cf6c483c  parts/antenna/08-propeller.svg
cdcbe2beff22a0ae4a96f1ff4cd8425348e815b77e0f6dabea71230c4d03f264  parts/antenna/09-ball-short.svg
41e870eda3452a0ccd668373cb445f2950cfd4475b76b5d4aa57439d6db52f27  parts/antenna/10-ball-tall.svg
8b7b765b0a2a5504451b3615ddd8a5bd89e085e60971e124923cb7111bb706f7  parts/antenna/11-ball-collar.svg
3ac4a03355fd3661913645cd8e313677bad69b33b870eded361288f46a85adec  parts/antenna/12-ball-bent.svg
5e19638ccb38d48c08e6a3f28e36a56701a89efe0896398c6d399a2f0f5d9d4c  parts/antenna/13-twin-balls.svg
ef43d80245796721f12a3f032f3eaf72ca4d863e1ee4d82d0d8f9afee69f4c6b  parts/antenna/14-ball-ring.svg
7e5679222b520bf53f9c4949ff62f6e377d8fb42616bb9d824f3e30fa264db0a  parts/body/01-barrel-wave.svg
b00248f104ffddc87fe00f4ca9ec0eaf941f92e88695a1a4a20681b867dae4e5  parts/body/02-short-can-cheer.svg
54fa2e17004fb330e400973c8a34efa34bef95419e208138876bf54934c749aa  parts/body/03-stacked-hips.svg
59a759de93656a8661d3081ec5377d7b4cf85f9f8de96060ea780103d151948b  parts/body/04-tall-can-down.svg
5fc444e5045c66d16bd5b30f9b52925f6b669a0c66bf2a6c90170010323d3264  parts/body/05-barrel-noodle-wave.svg
8d97e3ac994904bd7402f843e3215178518f442a391fb02ee6a900b0a34224fc  parts/body/06-trash-can-shrug.svg
d416e4bcda2ac788dddb78afc8f414e4ca61856ded2f43791ae05c9fbe60501f  parts/body/07-barrel-noodle-hips.svg
352c4d07fa43e43c6b8e919b6d4d332e03b6913b14aa9535c903d9eccfc14e6e  parts/body/08-trash-can-dangle.svg
27cd429d7b558f48af48589e9e4170f1c060dbe7e1888c79cf4f219dac8e0c29  parts/body/09-barrel-noodle-cheer.svg
f433d67986a3682f740100001eaf259ebe08d92ca36556619ab0e9023f6fdaa8  parts/body/10-trash-can-cheer.svg
2241ae683a3b107f5c10740667c70cdde13d313f1f80f1c921e3b77846e58270  parts/decal/01-dent.svg
a0e6b183bd5030ffddf3120b925eb76644de0c3463c36af211ea2da03dd32d2b  parts/decal/02-crack.svg
268e43b3b645abcad555a736e2849d3233a2dd0caa2d58e6e8824de1d1831975  parts/decal/03-scorch.svg
99f50d85043084b20c72ec7ba176ccfc5837f536785c6c4b1be93f21a3093d78  parts/decal/04-rust-spots.svg
265816638e942f36386fe3089dd018a97860aa9a447b73fce66ecc91e8e7c7f3  parts/decal/05-patch-rivets.svg
2a1e2d79f04e13671319acb31731d6a75c44f592d4c551c93b9423be4a1b4937  parts/decal/06-star-sticker.svg
64ff8df5190db161b63c53ae582b29d8e0fd94d58b361caf8521b72614495bf6  parts/decal/07-tape-x.svg
b7c584039e5160351e3962c4a10ee155369e1ea29c8c10f4e4aee68f2afd83a7  parts/decal/08-racing-stripe.svg
d73ee45705fecba6686b7c136dc6e15569fe47c6eebc11b86caef62be25c484b  parts/decal/09-panel-number.svg
8c39562fd5ebb1e89cbb83091f85f673d31973bc697a58d2d04b5977322c5a89  parts/decal/10-oil-drip.svg
ca4360ca5154fc5fae69a005e7e9503ec40cb5b57504d3dca6a90f0fcea882db  parts/eyes/01-round-goggles.svg
c60bfe9b41a1515f87f1701ba21b9634563b88343c04eed86a965eb2e6e1df60  parts/eyes/02-square-windows.svg
8a572a220970833a605578cc10a104657cef0e5bfd9fdf6e759a0debccad171b  parts/eyes/03-binoculars.svg
a7e332aa1edf11cffbc74eeec40a796e5e0d202cbc6c2b12f4d04439c0083a02  parts/eyes/04-sleepy-lids.svg
00349e9708b354d15d1b550f9d6314ebeac2c471db6141d61971be45d0dbbc4e  parts/eyes/05-cyclops-lamp.svg
a99b1f9c32177d4554609c3d1e4dc415e3c52c148322285066c6aa3445328c49  parts/eyes/06-slit-pupils.svg
3a00ebbda4ada8002ef840366479655d42680469893954a5c36e83e3319247d2  parts/eyes/07-plus-goggles.svg
9611fd66e20bcc9e77e4f51b018e0332853583f53eb3a320f0bba91d172a1c46  parts/eyes/08-cocky-brows.svg
63e7a62b0b075214f5a196095af7ecd01d91340bce47ffad0af9fcb5630df859  parts/eyes/09-visor-pupils.svg
573b02ec353a1cd924c12ebacd22c2f10c42128399d436028df0a4a3c8880942  parts/eyes/10-visor-sleepy.svg
b10e49f37c25d158a5d518038942c2f074d0124c3eba9e16d223d9cccdbef55c  parts/eyes/11-visor-glow.svg
4018726674cc55aa19a40bc8bd753424b4df3ee9f100cabfddb3803a940b587b  parts/eyes/12-visor-shifty.svg
d4d1a30544285da38c3f719aae75ac4777c5aa9a5317f792bf14bd8b2f695350  parts/eyes/13-visor-wide.svg
5000b9625b1d129ab65526f402c2e263a7d0eee12edfea4695b2ac520b3307bb  parts/eyes/14-twin-cups.svg
2b56be8e49a2bf2ddc662b856ac4607bf250b9bacbf90de667b71c27718e7044  parts/head/01-squat-can.svg
10089b912f5f8b06470e3ca4aae3c4113de879927ae76abd3900181930ff7e80  parts/head/02-tall-can.svg
598da7c0766fbe908dad21e66501fc128bf6a5bccf5253be242d0fd4376dbb98  parts/head/03-tapered-can.svg
c86dcff149cb10cd4b769e567036c5b90720668982d6d2a8b02a559a9ce20f00  parts/head/04-dome-can.svg
09b33ddaef32d9a031de8939efef6310f5ef0a528242b3a7398590f4ea7fac33  parts/head/05-hex-can.svg
321e0217dc4878fb1fffd4d596d56ac3ad8a190a394d088ecae49050f1777d5a  parts/head/06-wide-drum.svg
533ceca52facc917f971b830d5c641ab462f5e877abbbcd2416bb87eccfdc00d  parts/head/07-cone-cap.svg
7d5ec2d5928b86b4160b8501454f17f6aae4c8735a905773dfb0c4074b137e9d  parts/head/08-stacked-can.svg
2d831a1395a43d51327f0e27afdf6cc3379c44e8929a25313b0e8e32b3c76a27  parts/head/09-tall-dome.svg
46e76b0be262aba61e3294646cae526d409b936f9ee0f13ee67e3e01477ecc83  parts/head/10-bullet.svg
004a6e3bd72a60e93d73bf93cb65d4fa70378faaf6b110697b61b71f86cacded  parts/head/11-squat-dome.svg
e74f24b2ab6de2242035efcc22efeb9f2b26ef9e2aeac05d56f4e2fdd59e5438  parts/head/12-trash-lid.svg
70fecb4346f5db5f12e50e17df8e24e5702b95f0b095935bd961a64e5625d71e  parts/head/13-capsule.svg
252460cd4203ca4cfec2f14dc783b0b93528f3020698cf658db64b3d4d52cb42  parts/head/14-bell-dome.svg
c3e392f76857824a03ce0bd128093add0069150744c1c21f7a125c81cdc7b96f  parts/head/15-bell-jar.svg
db277a4ae3aaf8acfe637419eae3203f70988d7876053e35a7a34ecd287d5854  parts/head/16-trapezoid.svg
097a03a1b4491dd5f92d4b6d3154d5daf1baf8ea49c956f7a84fe0afe61a07e2  parts/head/17-lightbulb.svg
90126667e880f7d2ed921a1ead346b9150e0c982d76a2535397997992677bd50  parts/head/18-two-tier.svg
a519692d6af6c1a6a0aad590f99ad53a99dd88885a1e1da1127746237819b86c  parts/head/19-octo-nut.svg
d813b84e642e13f5467b8bd96a95d10024797887bb904375433309edeacbd5f1  parts/head/20-toaster.svg
a4ff0adf150ba1c1cdcd59fa22f8fcea36d2e8600b7c0f53bd6495443b2e0107  parts/head/21-tall-narrow.svg
1b79e2c1a43d17c5224d2b1097fbfebb00073efed5c5d4ac05902b2b2c79b20d  parts/head/22-sphere-neck.svg
2c5dd570b175541f39d310548503caf20b8567b53f4f84cef294f9096f3b8957  parts/mouth/01-vertical-slats.svg
c50ef4621fa1cf2af3df39a3ee912c31bce2bfbf807240d123af4c219b956f30  parts/mouth/02-horizontal-grille.svg
36778a42ea72d85ef4d167766139a21d11db9c160198cb54ec80b3970a907a9a  parts/mouth/03-circle-mesh.svg
ef690050e9480bdd8b57daabab34a89656c8d6c5d8cd2edba621ec13f6c48403  parts/mouth/04-hatch.svg
6bf30d7404faacdc59b2cc4d01f75da4441d534fafc5e40567de9e59f93a60cb  parts/mouth/05-zigzag-teeth.svg
561c720a07812728bcd10d9efd1a7d7a9f221264cc87c5b7a92dddae23defd92  parts/mouth/06-smile-slit.svg
0328cf9d4c4ced2a6e6b62bd4525eb0bf3da82e16b385c0a81820bee5d95e777  parts/mouth/07-frown-slit.svg
47144352f095ea44dc15c384c928074ff9f1015c03458a435eb50a5cb6732d72  parts/mouth/08-tiny-speaker.svg
ba03457ab47152119d8392650f5cab07243a03a9773d895a3f9e4fd62960d4c8  parts/mouth/09-chunky-grille.svg
f421db4507ef8abb9bdb17bae3130bb143bce0ccbeceba29f502b7c2aee8bb87  parts/mouth/10-teeth-row.svg
c35c715c3e801750323011096470b946c52ea78c08247f821a7b851b42b93890  parts/mouth/11-grin-grille.svg
8a1c4baf78b9964545c85c44f5e2f923e05e660d0028e9579b369b2c4f02f7e0  parts/mouth/12-speaker-slots.svg
02a2e7efa347c5cfe9af948bf82200cef85be2aabe92ecf7bdb8911af00f5203  parts/mouth/13-buck-teeth.svg
b82c4623990b569db0e30518129bef239125dae2a74aabf603f5737021f8bb16  parts/mouth/14-brick-teeth.svg
38ded82a59ab5f9057430bf0b5825d25ee831ae31e47fa61e4a0b0329a07b866  src/extras.ts
829e54877bf938126eda4d86e1d4ef9d399064ce4bbdee27b4dd7c38d5b4321f  src/generator.ts
ed9f6bfa7a790d1ddba945d32dd0dd2726b5e7d21bd42d71e73c2cab8f991ad0  src/head-meta.json
659c237b65dc07791759838f56a272d7c38eb561596140682c7114dedb619aa6  src/kit.ts
836b8a5b5dc869661d9a67f04b5f3cfa5219ce366dba2ced1eb4b67f18021ed6  src/kits.ts
eec1cac51e38f9fd2ea0a02bfcdf1eae9781b7cc2233f2f07790ca12caa4cbce  src/moods.ts
01f24f3cf436cfa96a9e4ebb5c1c36d4e5cccaf91cf95a1c4d44d8ad7c443ed1  src/parts.ts
a9099085d6beaac3e539f1dbb8f772a51a63b256099ee9cfe08ef177c30274de  src/styles/archetypes.ts
eca00ec519ab650cf1d193b73773e403572a82a4d6da6adeb083235f30041ce7  src/styles/arms.ts
146a0ff6ffd95802af5105988bd554fa70d03b3f958e25e97ff41d132dc791b9  src/styles/geom.ts
560c2d70e7c64034d1bb9686043f5ae6e41396452ae6c4844b35c28487ac955e  src/styles/index.ts
2ec06eb15baba14e9c673184dab656f1839fa37c1208647b730545cd32e1b1eb  src/styles/mob.ts
```
