import { HttpClient } from "@angular/common/http";
import { Service, computed, inject, signal } from "@angular/core";
import { toObservable } from "@angular/core/rxjs-interop";
import type { SignInCode, SignInConfig, SignedInSession } from "office-domain/wire";
import { type Observable, filter, firstValueFrom, map, take } from "rxjs";

import { reasonOf } from "../api/api-failure.ts";
import type { Presence } from "../recorder/describe-presence.ts";
import { DISCORD_CLIENT, type DiscordClient } from "./discord.ts";

export type SignIn =
  | { readonly kind: "signingIn" }
  | { readonly kind: "signedIn"; readonly token: string; readonly discord: DiscordClient }
  | { readonly kind: "failed"; readonly reason: string };

@Service()
export class Session {
  private readonly http = inject(HttpClient);

  private readonly createDiscordClient = inject(DISCORD_CLIENT);

  private readonly state = signal<SignIn>({ kind: "signingIn" });

  private readonly signedInAs = computed(() => {
    const state = this.state();

    return state.kind === "signedIn" ? state : null;
  });

  readonly signedIn = computed(() => this.signedInAs() !== null);

  readonly token = computed(() => this.signedInAs()?.token ?? null);

  readonly failure = computed(() => {
    const state = this.state();

    return state.kind === "failed" ? state.reason : null;
  });

  readonly onSignedIn: Observable<void> = toObservable(this.signedIn).pipe(
    filter((signedIn) => signedIn),
    take(1),
    map(() => undefined),
  );

  async signIn(): Promise<void> {
    try {
      this.state.set(await this.signInThroughDiscord());
    } catch (cause) {
      this.state.set({ kind: "failed", reason: reasonOf(cause) });
    }
  }

  async showPresence(presence: Presence): Promise<void> {
    try {
      await this.signedInAs()?.discord.commands.setActivity({ activity: presence });
    } catch (cause) {
      console.warn("Couldn't update the Rich Presence", cause);
    }
  }

  async openExternalLink(url: string): Promise<void> {
    await this.signedInAs()?.discord.commands.openExternalLink({ url });
  }

  private async signInThroughDiscord(): Promise<SignIn> {
    const { clientId } = await firstValueFrom(this.http.get<SignInConfig>("/api/config"));
    const discord = this.createDiscordClient(clientId);

    await discord.ready();

    const { code } = await discord.commands.authorize({
      client_id: clientId,
      response_type: "code",
      state: "",
      prompt: "none",
      scope: ["identify", "rpc.activities.write"],
    });

    const body: SignInCode = { code };

    const { accessToken, session } = await firstValueFrom(
      this.http.post<SignedInSession>("/api/token", body),
    );

    await discord.commands.authenticate({ access_token: accessToken });

    return { kind: "signedIn", token: session, discord };
  }
}
