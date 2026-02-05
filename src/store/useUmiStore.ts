import {
  Signer,
  Umi,
  createNoopSigner,
  publicKey,
  signerIdentity,
} from "@metaplex-foundation/umi";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import { createSignerFromWalletAdapter } from "@metaplex-foundation/umi-signer-wallet-adapters";
import { genesis } from "@metaplex-foundation/genesis";
import { mplToolbox } from "@metaplex-foundation/mpl-toolbox";
import { WalletAdapter } from "@solana/wallet-adapter-base";
import { create } from "zustand";

function getRpcUrl(): string {
  const rpcUrl = process.env.NEXT_PUBLIC_SOLANA_RPC_URL;
  if (!rpcUrl) {
    throw new Error('NEXT_PUBLIC_SOLANA_RPC_URL environment variable is required');
  }
  return rpcUrl;
}

function createDefaultUmi(): Umi {
  return createUmi(getRpcUrl())
    .use(
      signerIdentity(
        createNoopSigner(publicKey("11111111111111111111111111111111"))
      )
    )
    .use(mplToolbox())
    .use(genesis());
}

interface UmiState {
  umi: Umi | null;
  signer: Signer | undefined;
  getUmi: () => Umi;
  updateSigner: (signer: WalletAdapter) => void;
}

const useUmiStore = create<UmiState>()((set, get) => ({
  umi: null,
  signer: undefined,
  getUmi: () => {
    let umi = get().umi;
    if (!umi) {
      umi = createDefaultUmi();
      set({ umi });
    }
    return umi;
  },
  updateSigner: (signer) => {
    const currentSigner = get().signer;
    const newSigner = createSignerFromWalletAdapter(signer);

    if (
      !currentSigner ||
      currentSigner.publicKey.toString() !== newSigner.publicKey.toString()
    ) {
      set(() => ({ signer: newSigner }));
    }
  },
}));

export default useUmiStore;
