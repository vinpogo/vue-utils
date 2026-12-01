{
  description = "vue-utils development environment";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs =
    { nixpkgs, ... }:
    let
      systems = [
        "x86_64-linux"
        "aarch64-linux"
        "x86_64-darwin"
        "aarch64-darwin"
      ];
      forAllSystems = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
    in
    {
      devShells = forAllSystems (pkgs: {
        default = pkgs.mkShell {
          # corepack's pnpm shim runs the exact version pinned in
          # `packageManager` (package.json). nimver comes from npm
          # (devDependencies).
          packages = with pkgs; [
            nodejs_26
            corepack
            just
          ];
          # Download the pinned pnpm without asking.
          env.COREPACK_ENABLE_DOWNLOAD_PROMPT = "0";
        };
      });
    };
}
