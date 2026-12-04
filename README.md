# Mandate Market

小売店の仕入れエージェントが、店主の委任条件を満たす見積もりから最安値を選ぶ。委任の期限、USDC建ての上限、名前解決で得た販売者のアドレスを判定する。許可済みの販売者から上限超過の見積もりしか得られない場合は、店主の確認を待つ。

[構成と判断の仕方](architecture.md) · [ブラウザデモ](https://class-now.github.io/mandate-market/)

| 実演 | 確認した結果 |
|---|---|
| ENSv2 Sepolia | `mandate-market.eth` に販売エージェントのアドレスと説明を登録。許可額48.50 USDC、別の宛先、上限50 USDCを超える52 USDCで判断が変わる。[登録取引](https://sepolia.etherscan.io/tx/0xc6b13718452c6b57bdc7fb6c95bb801bdd63ef83a22cb65929eaa04c4c8c9b38) |
| Hedera Testnet | 0.001 HBARの見積もり0.056647 SAUCEが下限0.055を満たし、交換で0.056647 SAUCEを受領。レシートの手数料は1.45833812 test HBAR。下限0.060では `quote-below-minimum` で停止。[交換レシート](https://testnet.mirrornode.hedera.com/api/v1/contracts/results/0xc6a5549fc4dbe96eb765dfdb71af2cf759c85cdcaa626d3f846b8eb9bba5726e) |
| Tachi EVM on Bitcoin Signet | The deployed `MandateGuard` approved an order for 48.50 USDC and rejected an order for 52.00 USDC against a 50 USDC cap. [Deployment](https://signet.tachibtcscan.com/tx/790cd5bc914481aa11dab62b63458f27cab834c8a719836e4dfb7f5158c475ef) · [Approval](https://signet.tachibtcscan.com/tx/1f378a75af8b3be157031cbd813fc53a78a7ad5844516b4c782c37977e605ced) · [Rejection](https://signet.tachibtcscan.com/tx/c65263b6ae6a63b4127ee845acd126f5319a0909185a1b46ac9b7cb54908c621) |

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
node sepolia-demo.mjs mandate-market.eth 0x41B6A7B9f21E60DD4dB0fbdB54F31166459344F1
node sepolia-demo.mjs mandate-market.eth 0x0000000000000000000000000000000000000001
```

- Hedera TestnetのSaucerSwap V1で、指定したWHBARの量に対して受け取れるSAUCEを照会する。第2引数は試作用に示した受取下限で、見積もりが下限以上なら `quote-meets-minimum`、下回れば `wait` を出す。[SaucerSwap V1の見積もり仕様](https://docs.saucerswap.finance/developers/v1/swap/swap-quote)
- `mandate-market.eth` をSepoliaのUniversal Resolverで解決し、明示的に渡した許可先と照合して、48.50 USDCの模擬見積もりを判定する。[ENSv2の名前解決](https://docs.ens.domains/ensv2/tutorial-app-developers/)

## ブラウザデモ

```powershell
npm ci
npm run build
python -m http.server 4173 --bind 127.0.0.1 --directory dist
```

`http://127.0.0.1:4173/` で表示する。Web版とCLIは同じ判定とSepoliaの名前解決を使う。許可・宛先不一致・上限超過を選べ、独自の名前と見積もりも入力できる。既定の販売者はSepoliaに登録した `mandate-market.eth` で、価格は模擬値。公開ホストには `dist/` の3ファイルを配信する。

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

Tachi向けの `MandateGuard` は、指定したエージェントからの注文を対象に、販売先・1件の上限・期限・注文IDの重複を検査し、許可した注文をイベントに記録する。FoundryではCancunを指定し、上限ちょうどの許可と同じ注文の再承認拒否、上限超過、期限到達、未許可のエージェントと販売者の拒否を検証する。

## Verify the live Tachi and ENS evidence

```powershell
npm ci --ignore-scripts
node tachi-signnet.mjs
```

The verifier resolves `mandate-market.eth` live on Sepolia, checks that the result matches the seller in the deployed Signet contract, and reads both transaction receipts and approval flags from the public Tachi RPC. The 48.50 USDC call emitted `OrderApproved` for 48 test sats. The 52.00 USDC call returned `AmountOutsideMandate` and left its approval flag false. Its fee was 24 test sats. Signet deployment cost 427 test sats. The verifier runs without a wallet. [Tachi EVM documentation](https://docs.tachibtc.com/evm/)

## Reproduce the Hedera treasury agent’s LLM decisions

Install the repository dependencies and supply your own Gemini API key as `GEMINI_API_KEY` in your shell. The example below calls Gemini and simulates any permitted swap. The wallet shown is the funded testnet demo wallet. Simulation needs no signing key.

```powershell
$wallet = '0x41B6A7B9f21E60DD4dB0fbdB54F31166459344F1'
$routine = [datetime]::UtcNow.AddHours(8).ToString('yyyy-MM-ddTHH:mm:ssZ')
node hedera-swap.mjs 0.001 0.055 $wallet --llm $routine
$urgent = [datetime]::UtcNow.AddMinutes(2).ToString('yyyy-MM-ddTHH:mm:ssZ')
node hedera-swap.mjs 0.001 0.055 $wallet --llm $urgent
```

Gemini 3.1 Flash-Lite receives the live SaucerSwap V1 quote, the simulated output and gas estimate, the required amount and the procurement schedule. The example shop's next decision is five minutes away. It prefers a fee of at most 0.01 HBAR and assigns a cost of 1 test HBAR to a missed order. These are demonstration scenario settings. The CLI prints the model decision, its reason and the inputs. [Prompt, JSON schema and settings](hedera-decision.mjs) · [Gemini API documentation](https://ai.google.dev/gemini-api/docs/structured-output)

The CLI caps input at 0.001 HBAR and the transaction gas budget at 2 test HBAR. The router, fixed HBAR–SAUCE path, wallet recipient, receive floor and expiry are set by code or the operator. The simulation has to pass before the model runs. Timeout, API failure or an invalid response stops execution. For a testnet swap, substitute your own funded wallet and add `--execute`. The CLI reads its matching testnet key from standard input only after a `swap` decision. The model receives no wallet key, transaction data or signing tools.

In the recorded run both cases had a live quote of **0.056446 SAUCE** for **0.001 HBAR**, a receive floor of **0.055 SAUCE**, and estimated gas of **0.29828832 test HBAR**.

| Time left | Model decision | Observed outcome |
| --- | --- | --- |
| 7 h 59 min 56 s | `wait` in 5.184 s | The fee exceeded the shop’s preference and another decision fit before the deadline. No transaction was broadcast and the wallet nonce stayed at 1. |
| 116 s | `swap` in 1.805 s | Waiting would miss the order. The swap received 0.056446 SAUCE with an actual network fee of 0.25750045 test HBAR. The wallet nonce advanced to 2. [Mirror Node receipt](https://testnet.mirrornode.hedera.com/api/v1/contracts/results/0x01ca78d1604a292a9af7a97df3fcacd93792f675fa10b777a93677101268f378) |

## AI利用の記録

Codexが[企画の委任条件](architecture.md)をもとに、`mandate.mjs`の判定、`scenario.mjs`の固定データ、`demo.mjs`の出力、`mandate.test.mjs`のテストと、本READMEの初版を作成した。

Codexが`hedera-quote.mjs`と`sepolia-demo.mjs`のテストネット読み取り、`tachi/`の委任検査コントラクトとテスト、実行手順を追加した。

Codexが `ens-market.mjs` と `web/` のSepoliaブラウザデモ、`hedera-market.mjs` と `hedera-swap.mjs` の見積もり、交換前のシミュレーション、取引結果の照合を追加した。

Codexがテストネット接続の検証、ENSv2の公式CLIを用いた登録、公開デモへの登録名の反映、`architecture.md` の整理を担当した。依存ライブラリはviem、esbuild、Solidity、Foundryを使用する。

Codex assisted with deployment and test orders using Tachi's TypeScript SDK, wrote `tachi-signnet.mjs` to verify the public receipts and storage, and prepared footage and narration text for the demo. [Specification and build plan](architecture.md)

Codex wrote `hedera-decision.mjs`, added its guarded execution path to `hedera-swap.mjs`, and verified the two recorded cases. At runtime Gemini 3.1 Flash-Lite selects `swap` or `wait` for the treasury agent.
