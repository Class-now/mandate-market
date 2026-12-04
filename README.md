# Mandate Market ローカル試作

小売店の仕入れエージェントが、店主の委任条件を満たす見積もりから最安値を選ぶ。委任の期限、USDC建ての上限、名前解決で得た販売者のアドレスを判定する。許可済みの販売者から上限超過の見積もりしか得られない場合は、店主の確認を待つ。

固定データでの試作はNode.jsだけで実行できる。

```powershell
node demo.mjs
node --test mandate.test.mjs
```

デモは固定の名前解決と価格を使い、48.50 USDCの許可、52.00 USDCの確認待ち、委任失効時の保留を表示する。金額は1 USDCを1,000,000とする整数で比較する。

## テストネットの読み取り

```powershell
npm ci --ignore-scripts
node hedera-quote.mjs 1 55
node hedera-quote.mjs 1 60
node sepolia-demo.mjs ur.integration-tests.eth 0x2222222222222222222222222222222222222222
node sepolia-demo.mjs ur.integration-tests.eth 0x0000000000000000000000000000000000000001
```

- Hedera TestnetのSaucerSwap V1で、指定したWHBARの量に対して受け取れるSAUCEを照会する。第2引数は試作用に示した受取下限で、見積もりが下限以上なら `quote-meets-minimum`、下回れば `wait` を出す。[SaucerSwap V1の見積もり仕様](https://docs.saucerswap.finance/developers/v1/swap/swap-quote)
- SepoliaのENS公式テスト名を解決し、明示的に渡した許可先と照合して、48.50 USDCの模擬見積もりを判定する。[ENSのテスト名と期待アドレス](https://docs.ens.domains/resolvers/universal/)

## ブラウザデモ

```powershell
npm ci
npm run build
python -m http.server 4173 --bind 127.0.0.1 --directory dist
```

`http://127.0.0.1:4173/` で表示する。Web版とCLIは同じ判定とSepoliaの名前解決を使う。許可・宛先不一致・上限超過を選べ、独自の名前と見積もりも入力できる。現在の例は `ur.integration-tests.eth` を使い、価格は模擬値。作品用の名前を登録・解決した後、`web/example.mjs` に反映する。公開ホストには `dist/` の3ファイルを配信する。

## Hedera Testnetでの試験取引

```powershell
node hedera-swap.mjs 0.001 0.055 <funded-testnet-address>
```

最新の見積もりが受取下限を満たす場合だけ、署名なしでV1 RouterのHBARからSAUCEへの交換をシミュレーションする。テストネット資金がある自分のアドレスで実行するには、アドレスと一致するテストネット専用鍵を保管庫から標準入力に流し、同じコマンドに `--execute` を付ける。送信ハッシュを出力し、receiptが成功した後にSAUCEの `Transfer` ログで受取額を確認する。手数料は `gasUsed × effectiveGasPrice` で表示する。[SaucerSwap V1のHBAR交換仕様](https://docs.saucerswap.finance/developers/v1/swap/swap-hbar-for-tokens)

## 委任条件のSolidityテスト

```powershell
cd tachi
forge test
```

Tachi向けの `MandateGuard` は、指定したエージェントからの注文を対象に、販売先・1件の上限・期限・注文IDの重複を検査し、許可した注文をイベントに記録する。FoundryではCancunを指定し、上限ちょうどの許可と同じ注文の再承認拒否、上限超過、期限到達、未許可のエージェントと販売者の拒否を検証する。Tachi Signetへの配置と取引は準備中。[TachiのEVM手順](https://docs.tachibtc.com/evm/)

## AI利用の記録

Codexが[企画の委任条件](../plan.md)をもとに、`mandate.mjs`の判定、`scenario.mjs`の固定データ、`demo.mjs`の出力、`mandate.test.mjs`のテストと、本READMEの初版を作成した。

Codexが`hedera-quote.mjs`と`sepolia-demo.mjs`のテストネット読み取り、`tachi/`の委任検査コントラクトとテスト、実行手順を追加した。

Codexが `ens-market.mjs` と `web/` のSepoliaブラウザデモ、`hedera-market.mjs` と `hedera-swap.mjs` の見積もり、交換前のシミュレーション、取引結果の照合を追加した。
