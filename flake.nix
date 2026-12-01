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
          # pnpm reads `packageManager` in package.json and switches to that
          # exact version itself. nimver comes from npm (devDependencies).
          packages = with pkgs; [
            nodejs_26
            pnpm_10
            just
          ];
        };
      });
    };
}
