{
  description = "Skies by Veklom — Hermetic Cleanroom Reproducibility Flake (Canadian Sovereign Hybrid Cloud Fabric)";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-24.11";
  };

  outputs = { self, nixpkgs }:
    let
      supportedSystems = [ "x86_64-linux" "aarch64-linux" "aarch64-darwin" "x86_64-darwin" ];
      forAllSystems = f: nixpkgs.lib.genAttrs supportedSystems (system: f {
        pkgs = import nixpkgs { inherit system; };
      });
    in {
      devShells = forAllSystems ({ pkgs }: {
        default = pkgs.mkShell {
          name = "skies-by-veklom-cleanroom";
          packages = with pkgs; [
            nodejs_22
            sqlite
            wireguard-tools
            caddy
            jq
          ];
          shellHook = ''
            export NODE_ENV=production
            export TZ=UTC
            export LANG=C.UTF-8
            echo "Skies by Veklom Hermetic Cleanroom Shell ready (Node $(node --version))"
          '';
        };
      });

      checks = forAllSystems ({ pkgs }: {
        hermetic-descriptor-integrity = pkgs.runCommand "skies-hermetic-check" {
          src = self;
        } ''
          test -f "$src/package.json"
          test -f "$src/scripts/test_falsification_limits_matrix.mjs"
          test -f "$src/scripts/verify_enterprise_production_master.mjs"
          mkdir -p "$out"
          echo "HERMETIC_DESCRIPTOR_OK" > "$out/status.txt"
        '';
      });
    };
}
