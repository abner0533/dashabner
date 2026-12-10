#!/bin/bash
# Abre o Claude Code para fazer login com a conta do plano (uma vez só).
echo
echo "Vai abrir o Claude Code para você entrar com a sua conta. Faça assim:"
echo "  1. Se ele perguntar o tema das cores, só aperte Enter."
echo "  2. Escolha \"Claude account with subscription\" e aperte Enter."
echo "  3. O navegador abre: entre com a sua conta do Claude e clique em Autorizar."
echo "  4. Se perguntar se confia na pasta, escolha Yes e aperte Enter."
echo "  5. Quando aparecer a caixa para digitar, escreva /exit e aperte Enter."
echo
read -r -p "Aperte Enter para começar"
cd "$HOME" && claude
echo
echo "Pronto! Pode fechar esta janela e clicar em Rodar de novo na interface do espião."
