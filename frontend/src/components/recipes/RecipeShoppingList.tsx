import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import IconAction from "../common/IconAction";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import Checkbox from "@mui/material/Checkbox";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import RecipesApi from "../../api/RecipesApi";
import ShoppingListApi from "../../api/ShoppingListApi";
import { Recipe, RecipeIngredient } from "../../../../shared/model";
import { isRecipeUnit, RecipeUnit } from "../../../../shared/constants";
import { unitLabel } from "./units";
import useGoBack from "../../hooks/useGoBack";

export default function RecipeShoppingList() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const goBack = useGoBack();
	const { recipeId } = useParams();
	const [recipe, setRecipe] = useState<Recipe | null>(null);
	const [ingredients, setIngredients] = useState<RecipeIngredient[]>([]);
	const [selected, setSelected] = useState<Set<number>>(new Set());
	const [error, setError] = useState(false);
	const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");

	const goToShoppingList = () => {
		Promise.resolve(navigate("/shoppinglist/", { replace: true })).catch(
			console.log
		);
	};

	useEffect(() => {
		if (!recipeId) {
			return;
		}

		RecipesApi.getRecipe(recipeId)
			.then((r) => {
				setRecipe(r);
				setIngredients(r.ingredients.map((i) => ({ ...i })));
				setSelected(new Set(r.ingredients.map((_, i) => i)));
			})
			.catch(() => {
				setError(true);
			});
	}, [recipeId]);

	const toggle = (index: number) => {
		setSelected((prev) => {
			const next = new Set(prev);

			if (!next.delete(index)) {
				next.add(index);
			}

			return next;
		});
	};

	const update = (
		index: number,
		field: keyof RecipeIngredient,
		value: string
	) => {
		setIngredients((prev) =>
			prev.map((ing, i) =>
				i === index ? { ...ing, [field]: value } : ing
			)
		);
	};

	const add = () => {
		if (!recipe) {
			return;
		}

		const items = ingredients
			.filter((_, i) => selected.has(i))
			.map((i) =>
				`${i.amount} ${unitLabel(i.unit, t, i.amount)} ${i.name}`
					.replace(/\s+/g, " ")
					.trim()
			);

		setStatus("loading");
		ShoppingListApi.appendItems(items)
			.then(goToShoppingList)
			.catch((e: unknown) => {
				console.log(e);
				setStatus("error");
			});
	};

	return (
		<section>
			<section className="header">
				<h2>
					<div className="left">
						<IconAction
							label={t("common.back")}
							onClick={() => {
								goBack(`/recipes/${recipeId ?? ""}`);
							}}
						>
							<ChevronLeftIcon />
						</IconAction>
					</div>
					<div>
						<AddShoppingCartIcon />
						<span>{t("recipes.addToShoppingList")}</span>
					</div>
					<div className="right"></div>
				</h2>
			</section>
			<section className="content">
				<form
					className="grid"
					onSubmit={(e) => {
						e.preventDefault();
						add();
					}}
				>
					{error && <p>{t("recipes.notFound")}</p>}
					{!recipe && !error && (
						<div className="loader-container">
							<div className="loader"></div>
						</div>
					)}
					{recipe && (
						<>
							{status === "error" && (
								<div className="message error">
									{t("recipes.addFailed")}
								</div>
							)}
							<div className="grid-item full-width">
								{ingredients.map((ingredient, i) => (
									<div
										key={i}
										style={{
											display: "flex",
											alignItems: "center",
											padding: "var(--spacing)"
										}}
									>
										<Checkbox
											checked={selected.has(i)}
											onChange={() => {
												toggle(i);
											}}
											style={{
												marginRight: "var(--spacing)"
											}}
										/>
										<input
											type="text"
											aria-label={t("recipes.amount")}
											value={ingredient.amount}
											onChange={(e) => {
												update(
													i,
													"amount",
													e.target.value
												);
											}}
											style={{
												marginRight: "var(--spacing)",
												width: "80px"
											}}
										/>
										<Select
											size="small"
											displayEmpty
											inputProps={{
												"aria-label": t("common.unit")
											}}
											value={ingredient.unit}
											sx={{
												"& .MuiSelect-select": {
													margin: 0,
													minWidth: 0,
													backgroundColor:
														"#fff !important",
													color: "#000 !important"
												},
												"& .MuiSelect-icon": {
													color: "#000"
												}
											}}
											onChange={(e) => {
												update(
													i,
													"unit",
													e.target.value
												);
											}}
											style={{
												marginRight: "var(--spacing)",
												width: "100px"
											}}
										>
											<MenuItem value="">-</MenuItem>
											{ingredient.unit &&
												!isRecipeUnit(
													ingredient.unit
												) && (
													<MenuItem
														value={ingredient.unit}
													>
														{ingredient.unit}
													</MenuItem>
												)}
											{Object.values(RecipeUnit).map(
												(unit) => (
													<MenuItem
														key={unit}
														value={unit}
													>
														{unitLabel(unit, t)}
													</MenuItem>
												)
											)}
										</Select>
										<input
											type="text"
											aria-label={t("common.name")}
											value={ingredient.name}
											onChange={(e) => {
												update(
													i,
													"name",
													e.target.value
												);
											}}
											style={{ flexGrow: 1, minWidth: 0 }}
										/>
									</div>
								))}
							</div>
							{status === "loading" && (
								<div className="loader-container">
									<div className="loader"></div>
								</div>
							)}
							<div className="buttons full-width">
								<button
									type="submit"
									disabled={
										selected.size === 0 ||
										status === "loading"
									}
								>
									<span>{t("common.add")}</span>
								</button>
							</div>
						</>
					)}
				</form>
			</section>
		</section>
	);
}
